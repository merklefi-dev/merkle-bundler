pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./ISwapAdapter.sol";
import "./ILiquidityAdapter.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

interface ICamelotV3QuoterUnified {
    function quoteExactInputSingle(address tokenIn, address tokenOut, uint24 fee, uint256 amountIn, uint160 sqrtPriceLimitX96) external returns (uint256 amountOut);
}

interface ICamelotV3RouterUnified {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 deadline;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }
    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256 amountOut);
}

interface ICamelotV3PositionManager {
    struct MintParams {
        address token0;
        address token1;
        uint24 fee;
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

contract CamelotV3AdapterV2 is ISwapAdapter, ILiquidityAdapter, Ownable {
    using SafeERC20 for IERC20;

    address public immutable router;
    address public immutable quoter;
    address public immutable positionManager;
    uint24 public fee = 500;
    bool public active = true;
    uint256 public lastMintedTokenId;

    int24 private constant MIN_TICK = -887272;
    int24 private constant MAX_TICK = 887272;

    constructor(address _router, address _quoter, address _positionManager) Ownable(msg.sender) {
        router = _router;
        quoter = _quoter;
        positionManager = _positionManager;
    }

    function setFee(uint24 _fee) external onlyOwner {
        fee = _fee;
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

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external returns (uint256 amountOut) {
        try ICamelotV3QuoterUnified(quoter).quoteExactInputSingle(tokenIn, tokenOut, fee, amountIn, 0) returns (uint256 q) {
            return q;
        } catch {
            return 0;
        }
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline, bytes calldata data) external returns (uint256 amountOut) {
        uint24 useFee = fee;
        if (data.length >= 32) {
            useFee = uint24(abi.decode(data, (uint256)));
        }
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenIn).forceApprove(router, amountIn);
        ICamelotV3RouterUnified.ExactInputSingleParams memory params = ICamelotV3RouterUnified.ExactInputSingleParams({
            tokenIn: tokenIn,
            tokenOut: tokenOut,
            fee: useFee,
            recipient: msg.sender,
            deadline: deadline,
            amountIn: amountIn,
            amountOutMinimum: amountOutMin,
            sqrtPriceLimitX96: 0
        });
        amountOut = ICamelotV3RouterUnified(router).exactInputSingle(params);
        return amountOut;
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
        uint24 useFee = fee;
        int24 tickLower = MIN_TICK;
        int24 tickUpper = MAX_TICK;
        if (data.length >= 96) {
            (useFee, tickLower, tickUpper) = abi.decode(data, (uint24, int24, int24));
        } else if (data.length >= 32) {
            useFee = uint24(abi.decode(data, (uint256)));
        }
        IERC20(token0).safeTransferFrom(msg.sender, address(this), amount0Desired);
        IERC20(token1).safeTransferFrom(msg.sender, address(this), amount1Desired);
        IERC20(token0).forceApprove(positionManager, amount0Desired);
        IERC20(token1).forceApprove(positionManager, amount1Desired);
        ICamelotV3PositionManager.MintParams memory params = ICamelotV3PositionManager.MintParams({
            token0: token0,
            token1: token1,
            fee: useFee,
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
        if (tokenA < tokenB) {
            amountA = a0;
            amountB = a1;
        } else {
            amountA = a1;
            amountB = a0;
        }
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
        if (tokenA < tokenB) {
            amountA = a0;
            amountB = a1;
        } else {
            amountA = a1;
            amountB = a0;
        }
        return (amountA, amountB);
    }
}
