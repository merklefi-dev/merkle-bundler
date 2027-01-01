// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";

interface IGigaFactory {
    function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool);
    function createPool(address tokenA, address tokenB, uint24 fee) external returns (address pool);
}

interface IGigaPool {
    function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint32 feeProtocol, bool unlocked);
    function liquidity() external view returns (uint128);
    function token0() external view returns (address);
    function token1() external view returns (address);
    function fee() external view returns (uint24);
    function tickSpacing() external view returns (int24);
    function initialize(uint160 sqrtPriceX96) external;
    function swap(
        address recipient,
        bool zeroForOne,
        int256 amountSpecified,
        uint160 sqrtPriceLimitX96,
        bytes calldata data
    ) external returns (int256 amount0, int256 amount1);
}

interface INonfungiblePositionManager {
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
    struct IncreaseLiquidityParams {
        uint256 tokenId;
        uint256 amount0Desired;
        uint256 amount1Desired;
        uint256 amount0Min;
        uint256 amount1Min;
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
    function increaseLiquidity(IncreaseLiquidityParams calldata params) external payable returns (uint128 liquidity, uint256 amount0, uint256 amount1);
    function decreaseLiquidity(DecreaseLiquidityParams calldata params) external payable returns (uint256 amount0, uint256 amount1);
    function collect(CollectParams calldata params) external payable returns (uint256 amount0, uint256 amount1);
    function positions(uint256 tokenId) external view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1);
    function ownerOf(uint256 tokenId) external view returns (address);
    function transferFrom(address from, address to, uint256 tokenId) external;
}

interface IWETH {
    function deposit() external payable;
    function withdraw(uint256 amount) external;
}

contract GigaAdapter {
    using SafeERC20 for IERC20;

    address public immutable factory;
    address public immutable positionManager;
    address public immutable swapRouter;
    address public owner;
    uint256 public lastMintedTokenId;
    uint256 public lastSwapOut;

    uint160 private constant MIN_SQRT_RATIO = 4295128740;
    uint160 private constant MAX_SQRT_RATIO = 1461446703485210103287273052203988822378723970341;

    event SwapExecuted(address indexed tokenIn, address indexed tokenOut, uint256 amountIn, uint256 amountOut, uint24 fee);
    event LiquidityAdded(address indexed tokenA, address indexed tokenB, uint256 tokenId, uint128 liquidity, uint24 fee);
    event LiquidityRemoved(address indexed tokenA, address indexed tokenB, uint256 tokenId, uint256 amount0, uint256 amount1);
    event LiquidityIncreased(uint256 indexed tokenId, uint128 liquidity, uint256 amount0, uint256 amount1);
    event FeesCollected(uint256 indexed tokenId, uint256 amount0, uint256 amount1);
    event PoolCreated(address indexed tokenA, address indexed tokenB, address pool, uint24 fee);

    error ZeroAmount();
    error InvalidFee();
    error InvalidTickRange();
    error NotOwner();
    error TransferFailed();
    error PoolNotFound();
    error NotPool();
    error Slippage();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address _factory, address _positionManager, address _swapRouter) {
        factory = _factory;
        positionManager = _positionManager;
        swapRouter = _swapRouter;
        owner = msg.sender;
    }

    function getPool(address tokenA, address tokenB, uint24 fee) public view returns (address) {
        return IGigaFactory(factory).getPool(tokenA, tokenB, fee);
    }

    function createPool(address tokenA, address tokenB, uint24 fee, uint160 sqrtPriceX96) external returns (address pool) {
        if (fee == 0) revert InvalidFee();
        if (sqrtPriceX96 == 0) revert ZeroAmount();
        pool = IGigaFactory(factory).getPool(tokenA, tokenB, fee);
        if (pool == address(0)) {
            pool = IGigaFactory(factory).createPool(tokenA, tokenB, fee);
            IGigaPool(pool).initialize(sqrtPriceX96);
            emit PoolCreated(tokenA, tokenB, pool, fee);
        }
        return pool;
    }


    function _quotePool(address pool, address tokenIn, uint256 amountIn) internal view returns (uint256) {
        if (pool == address(0)) return 0;
        uint256 liquidity = IGigaPool(pool).liquidity();
        if (liquidity == 0) return 0;
        (uint160 sqrtPriceX96, , , , , , ) = IGigaPool(pool).slot0();
        if (sqrtPriceX96 == 0) return 0;
        uint256 fee = IGigaPool(pool).fee();
        uint256 amountAfterFee = amountIn * (1000000 - fee) / 1000000;
        bool zeroForOne = tokenIn == IGigaPool(pool).token0();
        uint256 reserveIn;
        uint256 reserveOut;
        if (zeroForOne) {
            reserveIn = Math.mulDiv(liquidity, 79228162514264337593543950336, sqrtPriceX96);
            reserveOut = Math.mulDiv(liquidity, sqrtPriceX96, 79228162514264337593543950336);
        } else {
            reserveIn = Math.mulDiv(liquidity, sqrtPriceX96, 79228162514264337593543950336);
            reserveOut = Math.mulDiv(liquidity, 79228162514264337593543950336, sqrtPriceX96);
        }
        return Math.mulDiv(reserveOut, amountAfterFee, reserveIn + amountAfterFee);
    }

    function dexName() external pure returns (string memory) { return "Giga"; }
    function dexVersion() external pure returns (string memory) { return "V3"; }
    function isActive() external pure returns (bool) { return true; }

    function quotePoolExternal(address pool, address tokenIn, uint256 amountIn) external view returns (uint256) {
        return _quotePool(pool, tokenIn, amountIn);
    }

    function _bestPool(address tokenIn, address tokenOut, uint256 amountIn) internal view returns (address bestPool, uint24 bestFee, uint256 bestQuote) {
        uint24[4] memory keys = [uint24(100), uint24(500), uint24(3000), uint24(10000)];
        address[4] memory pools;
        uint256 maxLiquidity = 0;
        for (uint256 i = 0; i < keys.length; i++) {
            try IGigaFactory(factory).getPool(tokenIn, tokenOut, keys[i]) returns (address p) { pools[i] = p; } catch { continue; }
            if (pools[i] == address(0)) continue;
            try IGigaPool(pools[i]).liquidity() returns (uint128 liq) {
                if (liq > maxLiquidity) maxLiquidity = liq;
            } catch {}
        }
        if (maxLiquidity == 0) return (address(0), 0, 0);
        for (uint256 i = 0; i < keys.length; i++) {
            if (pools[i] == address(0)) continue;
            uint256 liquidity;
            try IGigaPool(pools[i]).liquidity() returns (uint128 liq) { liquidity = liq; } catch { continue; }
            if (liquidity * 100 < maxLiquidity) continue;
            uint256 quote = 0;
            try this.quotePoolExternal(pools[i], tokenIn, amountIn) returns (uint256 q) { quote = q; } catch {}
            if (quote > bestQuote) {
                bestQuote = quote;
                bestPool = pools[i];
                bestFee = keys[i];
            }
        }
    }

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external view returns (uint256 amountOut) {
        (, , amountOut) = _bestPool(tokenIn, tokenOut, amountIn);
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256, bytes calldata data) external returns (uint256) {
        if (amountIn == 0) revert ZeroAmount();
        uint24 fee;
        address pool;
        if (data.length >= 32) {
            fee = abi.decode(data, (uint24));
            if (fee == 0) revert InvalidFee();
            pool = IGigaFactory(factory).getPool(tokenIn, tokenOut, fee);
        } else {
            (pool, fee, ) = _bestPool(tokenIn, tokenOut, amountIn);
        }
        if (pool == address(0)) revert PoolNotFound();

        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);

        address token0 = IGigaPool(pool).token0();
        bool zeroForOne = tokenIn == token0;
        uint160 sqrtPriceLimit = zeroForOne ? MIN_SQRT_RATIO : MAX_SQRT_RATIO;

        (int256 amount0, int256 amount1) = IGigaPool(pool).swap(
            msg.sender,
            zeroForOne,
            int256(amountIn),
            sqrtPriceLimit,
            abi.encode(tokenIn, fee)
        );

        uint256 out = zeroForOne ? uint256(-amount1) : uint256(-amount0);
        if (out < minOut) revert Slippage();
        lastSwapOut = out;
        emit SwapExecuted(tokenIn, tokenOut, amountIn, out, fee);
        return out;
    }

    function _swapCallback(int256 amount0Delta, int256 amount1Delta, bytes calldata data) internal {
        (address tokenIn, uint24 fee) = abi.decode(data, (address, uint24));
        address poolToken0 = IGigaPool(msg.sender).token0();
        address poolToken1 = IGigaPool(msg.sender).token1();
        address tokenOut = tokenIn == poolToken0 ? poolToken1 : poolToken0;
        if (msg.sender != IGigaFactory(factory).getPool(tokenIn, tokenOut, fee)) revert NotPool();
        uint256 amountToPay = amount0Delta > 0 ? uint256(amount0Delta) : uint256(amount1Delta);
        if (amountToPay > 0) {
            IERC20(tokenIn).safeTransfer(msg.sender, amountToPay);
        }
    }

    function uniswapV3SwapCallback(int256 a0, int256 a1, bytes calldata data) external { _swapCallback(a0, a1, data); }
    function gigaV3SwapCallback(int256 a0, int256 a1, bytes calldata data) external { _swapCallback(a0, a1, data); }
    function pancakeV3SwapCallback(int256 a0, int256 a1, bytes calldata data) external { _swapCallback(a0, a1, data); }
    function algebraSwapCallback(int256 a0, int256 a1, bytes calldata data) external { _swapCallback(a0, a1, data); }

    function addLiquidity(address tokenA, address tokenB, uint256 amountA, uint256 amountB, uint256 minA, uint256 minB, uint256 deadline, bytes calldata data) external returns (uint256, uint256, uint256) {
        (uint24 fee, int24 tickLower, int24 tickUpper) = abi.decode(data, (uint24, int24, int24));
        if (fee == 0) revert InvalidFee();
        if (tickLower >= tickUpper) revert InvalidTickRange();
        (address token0, address token1, uint256 amount0Desired, uint256 amount1Desired, uint256 min0, uint256 min1) = tokenA < tokenB
            ? (tokenA, tokenB, amountA, amountB, minA, minB)
            : (tokenB, tokenA, amountB, amountA, minB, minA);
        if (amount0Desired == 0 && amount1Desired == 0) revert ZeroAmount();
        IERC20(token0).safeTransferFrom(msg.sender, address(this), amount0Desired);
        IERC20(token1).safeTransferFrom(msg.sender, address(this), amount1Desired);
        IERC20(token0).forceApprove(positionManager, amount0Desired);
        IERC20(token1).forceApprove(positionManager, amount1Desired);
        INonfungiblePositionManager.MintParams memory params = INonfungiblePositionManager.MintParams({
            token0: token0,
            token1: token1,
            fee: fee,
            tickLower: tickLower,
            tickUpper: tickUpper,
            amount0Desired: amount0Desired,
            amount1Desired: amount1Desired,
            amount0Min: min0,
            amount1Min: min1,
            recipient: msg.sender,
            deadline: deadline
        });
        (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1) = INonfungiblePositionManager(positionManager).mint(params);
        lastMintedTokenId = tokenId;
        uint256 dust0 = IERC20(token0).balanceOf(address(this));
        if (dust0 > 0) IERC20(token0).safeTransfer(msg.sender, dust0);
        uint256 dust1 = IERC20(token1).balanceOf(address(this));
        if (dust1 > 0) IERC20(token1).safeTransfer(msg.sender, dust1);
        emit LiquidityAdded(tokenA, tokenB, tokenId, liquidity, fee);
        return (tokenA < tokenB ? amount0 : amount1, tokenA < tokenB ? amount1 : amount0, liquidity);
    }

    function removeLiquidity(address tokenA, address tokenB, uint256 liquidity, uint256 minA, uint256 minB, uint256 deadline, bytes calldata data) external returns (uint256, uint256) {
        uint256 tokenId = abi.decode(data, (uint256));
        if (liquidity == 0) revert ZeroAmount();
        (uint256 min0, uint256 min1) = tokenA < tokenB ? (minA, minB) : (minB, minA);
        INonfungiblePositionManager.DecreaseLiquidityParams memory decParams = INonfungiblePositionManager.DecreaseLiquidityParams({
            tokenId: tokenId,
            liquidity: uint128(liquidity),
            amount0Min: min0,
            amount1Min: min1,
            deadline: deadline
        });
        INonfungiblePositionManager(positionManager).decreaseLiquidity(decParams);
        INonfungiblePositionManager.CollectParams memory colParams = INonfungiblePositionManager.CollectParams({
            tokenId: tokenId,
            recipient: msg.sender,
            amount0Max: type(uint128).max,
            amount1Max: type(uint128).max
        });
        (uint256 c0, uint256 c1) = INonfungiblePositionManager(positionManager).collect(colParams);
        emit LiquidityRemoved(tokenA, tokenB, tokenId, c0, c1);
        return (c0, c1);
    }

    event FeesClaimed(address tokenA, address tokenB, uint256 tokenId, uint256 amount0, uint256 amount1);

    function claimFees(address tokenA, address tokenB, uint256 deadline, bytes calldata data) external returns (uint256, uint256) {
        uint256 tokenId = abi.decode(data, (uint256));
        INonfungiblePositionManager.CollectParams memory colParams = INonfungiblePositionManager.CollectParams({
            tokenId: tokenId,
            recipient: msg.sender,
            amount0Max: type(uint128).max,
            amount1Max: type(uint128).max
        });
        (uint256 c0, uint256 c1) = INonfungiblePositionManager(positionManager).collect(colParams);
        emit FeesClaimed(tokenA, tokenB, tokenId, c0, c1);
        return (c0, c1);
    }

    function increaseLiquidity(uint256 tokenId, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, uint256 deadline) external returns (uint128, uint256, uint256) {
        (, , address token0, address token1, , , , , , , , ) = INonfungiblePositionManager(positionManager).positions(tokenId);
        IERC20(token0).safeTransferFrom(msg.sender, address(this), amount0Desired);
        IERC20(token1).safeTransferFrom(msg.sender, address(this), amount1Desired);
        IERC20(token0).forceApprove(positionManager, amount0Desired);
        IERC20(token1).forceApprove(positionManager, amount1Desired);
        INonfungiblePositionManager.IncreaseLiquidityParams memory params = INonfungiblePositionManager.IncreaseLiquidityParams({
            tokenId: tokenId,
            amount0Desired: amount0Desired,
            amount1Desired: amount1Desired,
            amount0Min: amount0Min,
            amount1Min: amount1Min,
            deadline: deadline
        });
        (uint128 liquidity, uint256 amount0, uint256 amount1) = INonfungiblePositionManager(positionManager).increaseLiquidity(params);
        uint256 dust0 = IERC20(token0).balanceOf(address(this));
        if (dust0 > 0) IERC20(token0).safeTransfer(msg.sender, dust0);
        uint256 dust1 = IERC20(token1).balanceOf(address(this));
        if (dust1 > 0) IERC20(token1).safeTransfer(msg.sender, dust1);
        emit LiquidityIncreased(tokenId, liquidity, amount0, amount1);
        return (liquidity, amount0, amount1);
    }

    function collectFees(uint256 tokenId, address recipient) external returns (uint256, uint256) {
        INonfungiblePositionManager.CollectParams memory params = INonfungiblePositionManager.CollectParams({
            tokenId: tokenId,
            recipient: recipient,
            amount0Max: type(uint128).max,
            amount1Max: type(uint128).max
        });
        (uint256 amount0, uint256 amount1) = INonfungiblePositionManager(positionManager).collect(params);
        emit FeesCollected(tokenId, amount0, amount1);
        return (amount0, amount1);
    }

    function getPosition(uint256 tokenId) external view returns (address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint128 tokensOwed0, uint128 tokensOwed1) {
        (, , token0, token1, fee, tickLower, tickUpper, liquidity, , , tokensOwed0, tokensOwed1) = INonfungiblePositionManager(positionManager).positions(tokenId);
    }

    function rescueToken(address token, uint256 amount, address to) external onlyOwner {
        IERC20(token).safeTransfer(to, amount);
    }

    receive() external payable {}
}