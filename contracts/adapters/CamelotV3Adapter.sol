// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";
import "../interfaces/ISwapAdapter.sol";
import "../interfaces/ILiquidityAdapter.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

interface ICamelotV3Factory {
    function poolByPair(address tokenA, address tokenB) external view returns (address pool);
    function createPool(address tokenA, address tokenB) external returns (address pool);
}

interface ICamelotV3Pool {
    function globalState() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 feeZto, uint16 feeOtz, uint16 timepointIndex, uint16 communityFeeToken0, uint16 communityFeeToken1, bool unlocked);
    function liquidity() external view returns (uint128);
    function token0() external view returns (address);
    function token1() external view returns (address);
    function initialize(uint160 sqrtPriceX96) external;
    function swap(
        address recipient,
        bool zeroToOne,
        int256 amountSpecified,
        uint160 limitSqrtPrice,
        bytes calldata data
    ) external returns (int256 amount0, int256 amount1);
}

interface ICamelotV3PositionManager {
    struct MintParams {
        address token0;
        address token1;
        int24 tickLower;
        int24 tickUpper;
        uint256 amount0Desired;
        uint256 amount1Desired;
        uint256 amount0Min;
        uint256 amount1Min;
        address recipient;
        uint256 deadline;
    }
    struct DecreaseLiquidityParams {
        uint256 tokenId;
        uint128 liquidity;
        uint256 amount0Min;
        uint256 amount1Min;
        uint256 deadline;
    }
    struct CollectParams {
        uint256 tokenId;
        address recipient;
        uint128 amount0Max;
        uint128 amount1Max;
    }
    function mint(MintParams calldata params) external payable returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1);
    function decreaseLiquidity(DecreaseLiquidityParams calldata params) external payable returns (uint256 amount0, uint256 amount1);
    function collect(CollectParams calldata params) external payable returns (uint256 amount0, uint256 amount1);
}

contract CamelotV3Adapter is ISwapAdapter, ILiquidityAdapter, Ownable {
    using SafeERC20 for IERC20;

    address public immutable factory;
    address public immutable positionManager;
    bool public active = true;
    uint256 public lastMintedTokenId;
    uint256 public lastSwapOut;

    uint160 private constant MIN_SQRT_RATIO = 4295128740;
    uint160 private constant MAX_SQRT_RATIO = 1461446703485210103287273052203988822378723970341;
    uint256 private constant Q96 = 79228162514264337593543950336;
    int24 private constant MIN_TICK = -887272;
    int24 private constant MAX_TICK = 887272;

    event SwapExecuted(address indexed tokenIn, address indexed tokenOut, uint256 amountIn, uint256 amountOut);
    event PoolCreated(address tokenA, address tokenB, address pool);
    event FeesClaimed(address tokenA, address tokenB, uint256 tokenId, uint256 amount0, uint256 amount1);

    error ZeroAmount();
    error PoolNotFound();
    error NotPool();
    error Slippage();

    constructor(address _factory, address _positionManager) Ownable(msg.sender) {
        factory = _factory;
        positionManager = _positionManager;
    }

    function dexName() external pure override(ISwapAdapter, ILiquidityAdapter) returns (string memory) {
        return "Camelot";
    }

    function dexVersion() external pure override(ISwapAdapter, ILiquidityAdapter) returns (string memory) {
        return "V3";
    }

    function isActive() external view override(ISwapAdapter, ILiquidityAdapter) returns (bool) {
        return active;
    }

    function getPool(address tokenA, address tokenB) public view returns (address) {
        return ICamelotV3Factory(factory).poolByPair(tokenA, tokenB);
    }

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external view returns (uint256 amountOut) {
        address pool = ICamelotV3Factory(factory).poolByPair(tokenIn, tokenOut);
        if (pool == address(0)) return 0;
        uint256 liquidity = ICamelotV3Pool(pool).liquidity();
        if (liquidity == 0) return 0;
        (uint160 sqrtPriceX96, , uint16 feeZto, uint16 feeOtz, , , , ) = ICamelotV3Pool(pool).globalState();
        if (sqrtPriceX96 == 0) return 0;
        bool zeroForOne = tokenIn == ICamelotV3Pool(pool).token0();
        uint256 fee = zeroForOne ? feeZto : feeOtz;
        uint256 amountAfterFee = amountIn * (1000000 - fee) / 1000000;
        uint256 reserveIn;
        uint256 reserveOut;
        if (zeroForOne) {
            reserveIn = Math.mulDiv(liquidity, Q96, sqrtPriceX96);
            reserveOut = Math.mulDiv(liquidity, sqrtPriceX96, Q96);
        } else {
            reserveIn = Math.mulDiv(liquidity, sqrtPriceX96, Q96);
            reserveOut = Math.mulDiv(liquidity, Q96, sqrtPriceX96);
        }
        return Math.mulDiv(reserveOut, amountAfterFee, reserveIn + amountAfterFee);
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256, bytes calldata) external returns (uint256 amountOut) {
        if (amountIn == 0) revert ZeroAmount();
        address pool = ICamelotV3Factory(factory).poolByPair(tokenIn, tokenOut);
        if (pool == address(0)) revert PoolNotFound();
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        bool zeroForOne = tokenIn == ICamelotV3Pool(pool).token0();
        uint160 sqrtPriceLimit = zeroForOne ? MIN_SQRT_RATIO + 1 : MAX_SQRT_RATIO - 1;
        (int256 amount0, int256 amount1) = ICamelotV3Pool(pool).swap(
            msg.sender,
            zeroForOne,
            int256(amountIn),
            sqrtPriceLimit,
            abi.encode(tokenIn)
        );
        amountOut = zeroForOne ? uint256(-amount1) : uint256(-amount0);
        if (amountOut < amountOutMin) revert Slippage();
        lastSwapOut = amountOut;
        emit SwapExecuted(tokenIn, tokenOut, amountIn, amountOut);
        return amountOut;
    }

    function algebraSwapCallback(int256 amount0Delta, int256 amount1Delta, bytes calldata data) external {
        address tokenIn = abi.decode(data, (address));
        address poolToken0 = ICamelotV3Pool(msg.sender).token0();
        address poolToken1 = ICamelotV3Pool(msg.sender).token1();
        address tokenOut = tokenIn == poolToken0 ? poolToken1 : poolToken0;
        if (msg.sender != ICamelotV3Factory(factory).poolByPair(tokenIn, tokenOut)) revert NotPool();
        uint256 amountToPay = amount0Delta > 0 ? uint256(amount0Delta) : uint256(amount1Delta);
        if (amountToPay > 0) {
            IERC20(tokenIn).safeTransfer(msg.sender, amountToPay);
        }
    }

    function addLiquidity(
        address tokenA,
        address tokenB,
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256 amountAMin,
        uint256 amountBMin,
        uint256 deadline,
        bytes calldata data
    ) external returns (uint256 amountA, uint256 amountB, uint256 liquidity) {
        address token0 = tokenA < tokenB ? tokenA : tokenB;
        address token1 = tokenA < tokenB ? tokenB : tokenA;
        uint256 amount0Desired = tokenA < tokenB ? amountADesired : amountBDesired;
        uint256 amount1Desired = tokenA < tokenB ? amountBDesired : amountADesired;
        uint256 amount0Min = tokenA < tokenB ? amountAMin : amountBMin;
        uint256 amount1Min = tokenA < tokenB ? amountBMin : amountAMin;
        int24 tickLower = MIN_TICK;
        int24 tickUpper = MAX_TICK;
        if (data.length >= 64) {
            (tickLower, tickUpper) = abi.decode(data, (int24, int24));
        }
        IERC20(token0).safeTransferFrom(msg.sender, address(this), amount0Desired);
        IERC20(token1).safeTransferFrom(msg.sender, address(this), amount1Desired);
        IERC20(token0).forceApprove(positionManager, amount0Desired);
        IERC20(token1).forceApprove(positionManager, amount1Desired);
        ICamelotV3PositionManager.MintParams memory params = ICamelotV3PositionManager.MintParams({
            token0: token0,
            token1: token1,
            tickLower: tickLower,
            tickUpper: tickUpper,
            amount0Desired: amount0Desired,
            amount1Desired: amount1Desired,
            amount0Min: amount0Min,
            amount1Min: amount1Min,
            recipient: msg.sender,
            deadline: deadline
        });
        (uint256 tokenId, uint128 liq, uint256 a0, uint256 a1) = ICamelotV3PositionManager(positionManager).mint(params);
        lastMintedTokenId = tokenId;
        uint256 dust0 = IERC20(token0).balanceOf(address(this));
        if (dust0 > 0) IERC20(token0).safeTransfer(msg.sender, dust0);
        uint256 dust1 = IERC20(token1).balanceOf(address(this));
        if (dust1 > 0) IERC20(token1).safeTransfer(msg.sender, dust1);
        amountA = tokenA < tokenB ? a0 : a1;
        amountB = tokenA < tokenB ? a1 : a0;
        liquidity = uint256(liq);
        return (amountA, amountB, liquidity);
    }

    function removeLiquidity(
        address tokenA,
        address tokenB,
        uint256 liquidity,
        uint256 amountAMin,
        uint256 amountBMin,
        uint256 deadline,
        bytes calldata data
    ) external returns (uint256 amountA, uint256 amountB) {
        uint256 tokenId = abi.decode(data, (uint256));
        ICamelotV3PositionManager.DecreaseLiquidityParams memory dec = ICamelotV3PositionManager.DecreaseLiquidityParams({
            tokenId: tokenId,
            liquidity: uint128(liquidity),
            amount0Min: tokenA < tokenB ? amountAMin : amountBMin,
            amount1Min: tokenA < tokenB ? amountBMin : amountAMin,
            deadline: deadline
        });
        (uint256 a0, uint256 a1) = ICamelotV3PositionManager(positionManager).decreaseLiquidity(dec);
        ICamelotV3PositionManager.CollectParams memory col = ICamelotV3PositionManager.CollectParams({
            tokenId: tokenId,
            recipient: msg.sender,
            amount0Max: type(uint128).max,
            amount1Max: type(uint128).max
        });
        (a0, a1) = ICamelotV3PositionManager(positionManager).collect(col);
        amountA = tokenA < tokenB ? a0 : a1;
        amountB = tokenA < tokenB ? a1 : a0;
        return (amountA, amountB);
    }

    function createPool(address tokenA, address tokenB, uint24, uint160 sqrtPriceX96) external returns (address pool) {
        if (sqrtPriceX96 == 0) revert ZeroAmount();
        pool = ICamelotV3Factory(factory).poolByPair(tokenA, tokenB);
        if (pool == address(0)) {
            pool = ICamelotV3Factory(factory).createPool(tokenA, tokenB);
            ICamelotV3Pool(pool).initialize(sqrtPriceX96);
            emit PoolCreated(tokenA, tokenB, pool);
        }
        return pool;
    }

    function claimFees(address tokenA, address tokenB, uint256, bytes calldata data) external returns (uint256, uint256) {
        uint256 tokenId = abi.decode(data, (uint256));
        ICamelotV3PositionManager.CollectParams memory col = ICamelotV3PositionManager.CollectParams({
            tokenId: tokenId,
            recipient: msg.sender,
            amount0Max: type(uint128).max,
            amount1Max: type(uint128).max
        });
        (uint256 c0, uint256 c1) = ICamelotV3PositionManager(positionManager).collect(col);
        emit FeesClaimed(tokenA, tokenB, tokenId, c0, c1);
        return (c0, c1);
    }
}
