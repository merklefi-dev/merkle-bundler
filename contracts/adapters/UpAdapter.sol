// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";

interface IAeroFactory {
    function getPool(address tokenA, address tokenB, int24 tickSpacing) external view returns (address pool);
    function createPool(address tokenA, address tokenB, int24 tickSpacing, uint160 sqrtPriceX96) external returns (address pool);
}

interface IAeroPositionManager {
    struct MintParams { address token0; address token1; int24 tickSpacing; int24 tickLower; int24 tickUpper; uint256 amount0Desired; uint256 amount1Desired; uint256 amount0Min; uint256 amount1Min; address recipient; uint256 deadline; uint160 sqrtPriceX96; }
    struct IncreaseLiquidityParams { uint256 tokenId; uint256 amount0Desired; uint256 amount1Desired; uint256 amount0Min; uint256 amount1Min; uint256 deadline; }
    struct DecreaseLiquidityParams { uint256 tokenId; uint128 liquidity; uint256 amount0Min; uint256 amount1Min; uint256 deadline; }
    struct CollectParams { uint256 tokenId; address recipient; uint128 amount0Max; uint128 amount1Max; }
    function mint(MintParams calldata params) external payable returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1);
    function increaseLiquidity(IncreaseLiquidityParams calldata params) external payable returns (uint128 liquidity, uint256 amount0, uint256 amount1);
    function decreaseLiquidity(DecreaseLiquidityParams calldata params) external payable returns (uint256 amount0, uint256 amount1);
    function collect(CollectParams calldata params) external payable returns (uint256 amount0, uint256 amount1);
    function positions(uint256 tokenId) external view returns (uint96 nonce, address operator, address token0, address token1, int24 tickSpacing, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1);
}

interface IAeroPool {
    function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, bool unlocked);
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

contract UpAdapter {
    using SafeERC20 for IERC20;

    address public immutable factory;
    address public immutable positionManager;
    uint256 public lastMintedTokenId;
    address public owner;
    uint256 public lastSwapOut;

    uint160 private constant MIN_SQRT_RATIO = 4295128741;
    uint160 private constant MAX_SQRT_RATIO = 1461446703485210103287273052203988822378723970340;
    uint256 private constant Q96 = 79228162514264337593543950336;

    event SwapExecuted(address indexed tokenIn, address indexed tokenOut, uint256 amountIn, uint256 amountOut, int24 tickSpacing);

    error ZeroAmount();
    error PoolNotFound();
    error NotPool();
    error Slippage();
    error NotOwner();
    error InvalidTickRange();
    event PoolCreated(address tokenA, address tokenB, address pool, int24 tickSpacing);
    event LiquidityAdded(address tokenA, address tokenB, uint256 tokenId, uint128 liquidity, int24 tickSpacing);
    event LiquidityRemoved(address tokenA, address tokenB, uint256 tokenId, uint256 amount0, uint256 amount1);
    event FeesClaimed(address tokenA, address tokenB, uint256 tokenId, uint256 amount0, uint256 amount1);

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address _factory, address _positionManager) {
        factory = _factory;
        positionManager = _positionManager;
        owner = msg.sender;
    }

    function dexName() external pure returns (string memory) {
        return "Up";
    }

    function dexVersion() external pure returns (string memory) {
        return "CL";
    }

    function isActive() external pure returns (bool) {
        return true;
    }

    function getPool(address tokenA, address tokenB, int24 tickSpacing) public view returns (address) {
        return IAeroFactory(factory).getPool(tokenA, tokenB, tickSpacing);
    }

    function _quotePool(address pool, address tokenIn, uint256 amountIn) internal view returns (uint256) {
        if (pool == address(0)) return 0;
        if (IAeroPool(pool).liquidity() == 0) return 0;
        (uint160 sqrtPriceX96, , , , , ) = IAeroPool(pool).slot0();
        if (sqrtPriceX96 == 0) return 0;
        uint256 fee = 0;
        try IAeroPool(pool).fee() returns (uint24 poolFee) {
            fee = poolFee;
        } catch {}
        uint256 amountAfterFee = amountIn * (1000000 - fee) / 1000000;
        uint256 liquidity = IAeroPool(pool).liquidity();
        bool zeroForOne = tokenIn == IAeroPool(pool).token0();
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

    function _bestPool(address tokenIn, address tokenOut, uint256 amountIn) internal view returns (address bestPool, int24 bestSpacing, uint256 bestQuote) {
        int24[6] memory spacings = [int24(1), int24(10), int24(50), int24(100), int24(200), int24(2000)];
        address[6] memory pools;
        uint256 maxLiquidity = 0;
        for (uint256 i = 0; i < spacings.length; i++) {
            try IAeroFactory(factory).getPool(tokenIn, tokenOut, spacings[i]) returns (address p) { pools[i] = p; } catch { continue; }
            if (pools[i] == address(0)) continue;
            try IAeroPool(pools[i]).liquidity() returns (uint128 liq) {
                if (liq > maxLiquidity) maxLiquidity = liq;
            } catch {}
        }
        if (maxLiquidity == 0) return (address(0), 0, 0);
        for (uint256 i = 0; i < spacings.length; i++) {
            if (pools[i] == address(0)) continue;
            uint256 liquidity;
            try IAeroPool(pools[i]).liquidity() returns (uint128 liq) { liquidity = liq; } catch { continue; }
            if (liquidity * 100 < maxLiquidity) continue;
            uint256 quote = _quotePool(pools[i], tokenIn, amountIn);
            if (quote > bestQuote) {
                bestQuote = quote;
                bestPool = pools[i];
                bestSpacing = spacings[i];
            }
        }
    }

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external view returns (uint256 amountOut) {
        (, , amountOut) = _bestPool(tokenIn, tokenOut, amountIn);
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256, bytes calldata data) external returns (uint256) {
        if (amountIn == 0) revert ZeroAmount();
        address pool;
        int24 tickSpacing;
        if (data.length >= 32) {
            tickSpacing = abi.decode(data, (int24));
            pool = IAeroFactory(factory).getPool(tokenIn, tokenOut, tickSpacing);
        } else {
            (pool, tickSpacing, ) = _bestPool(tokenIn, tokenOut, amountIn);
        }
        if (pool == address(0)) revert PoolNotFound();

        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);

        bool zeroForOne = tokenIn == IAeroPool(pool).token0();
        uint160 sqrtPriceLimit = zeroForOne ? MIN_SQRT_RATIO : MAX_SQRT_RATIO;

        (int256 amount0, int256 amount1) = IAeroPool(pool).swap(
            msg.sender,
            zeroForOne,
            int256(amountIn),
            sqrtPriceLimit,
            abi.encode(tokenIn, tickSpacing)
        );

        uint256 out = zeroForOne ? uint256(-amount1) : uint256(-amount0);
        if (out < minOut) revert Slippage();
        lastSwapOut = out;
        emit SwapExecuted(tokenIn, tokenOut, amountIn, out, tickSpacing);
        return out;
    }

    function uniswapV3SwapCallback(int256 amount0Delta, int256 amount1Delta, bytes calldata data) external {
        (address tokenIn, int24 tickSpacing) = abi.decode(data, (address, int24));
        address poolToken0 = IAeroPool(msg.sender).token0();
        address poolToken1 = IAeroPool(msg.sender).token1();
        address tokenOut = tokenIn == poolToken0 ? poolToken1 : poolToken0;
        if (msg.sender != IAeroFactory(factory).getPool(tokenIn, tokenOut, tickSpacing)) revert NotPool();
        uint256 amountToPay = amount0Delta > 0 ? uint256(amount0Delta) : uint256(amount1Delta);
        if (amountToPay > 0) {
            IERC20(tokenIn).safeTransfer(msg.sender, amountToPay);
        }
    }

    function createPool(address tokenA, address tokenB, uint24 fee, uint160 sqrtPriceX96) external returns (address pool) {
        int24 tickSpacing = int24(uint24(fee));
        if (tickSpacing <= 0) revert InvalidTickRange();
        if (sqrtPriceX96 == 0) revert ZeroAmount();
        pool = IAeroFactory(factory).getPool(tokenA, tokenB, tickSpacing);
        if (pool == address(0)) {
            pool = IAeroFactory(factory).createPool(tokenA, tokenB, tickSpacing, sqrtPriceX96);
            emit PoolCreated(tokenA, tokenB, pool, tickSpacing);
        }
        return pool;
    }

    function addLiquidity(address tokenA, address tokenB, uint256 amountA, uint256 amountB, uint256 minA, uint256 minB, uint256 deadline, bytes calldata data) external returns (uint256, uint256, uint256) {
        (int24 tickSpacing, int24 tickLower, int24 tickUpper) = abi.decode(data, (int24, int24, int24));
        if (tickLower >= tickUpper) revert InvalidTickRange();
        (address token0, address token1, uint256 amount0Desired, uint256 amount1Desired, uint256 min0, uint256 min1) = tokenA < tokenB
            ? (tokenA, tokenB, amountA, amountB, minA, minB)
            : (tokenB, tokenA, amountB, amountA, minB, minA);
        if (amount0Desired == 0 && amount1Desired == 0) revert ZeroAmount();
        IERC20(token0).safeTransferFrom(msg.sender, address(this), amount0Desired);
        IERC20(token1).safeTransferFrom(msg.sender, address(this), amount1Desired);
        IERC20(token0).forceApprove(positionManager, amount0Desired);
        IERC20(token1).forceApprove(positionManager, amount1Desired);
        IAeroPositionManager.MintParams memory params = IAeroPositionManager.MintParams({
            token0: token0, token1: token1, tickSpacing: tickSpacing,
            tickLower: tickLower, tickUpper: tickUpper,
            amount0Desired: amount0Desired, amount1Desired: amount1Desired,
            amount0Min: min0, amount1Min: min1,
            recipient: msg.sender, deadline: deadline, sqrtPriceX96: 0
        });
        (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1) = IAeroPositionManager(positionManager).mint(params);
        lastMintedTokenId = tokenId;
        uint256 dust0 = IERC20(token0).balanceOf(address(this));
        if (dust0 > 0) IERC20(token0).safeTransfer(msg.sender, dust0);
        uint256 dust1 = IERC20(token1).balanceOf(address(this));
        if (dust1 > 0) IERC20(token1).safeTransfer(msg.sender, dust1);
        emit LiquidityAdded(tokenA, tokenB, tokenId, liquidity, tickSpacing);
        return (tokenA < tokenB ? amount0 : amount1, tokenA < tokenB ? amount1 : amount0, liquidity);
    }

    function removeLiquidity(address tokenA, address tokenB, uint256 liquidity, uint256 minA, uint256 minB, uint256 deadline, bytes calldata data) external returns (uint256, uint256) {
        uint256 tokenId = abi.decode(data, (uint256));
        if (liquidity == 0) revert ZeroAmount();
        (uint256 min0, uint256 min1) = tokenA < tokenB ? (minA, minB) : (minB, minA);
        IAeroPositionManager(positionManager).decreaseLiquidity(IAeroPositionManager.DecreaseLiquidityParams({
            tokenId: tokenId, liquidity: uint128(liquidity), amount0Min: min0, amount1Min: min1, deadline: deadline
        }));
        (uint256 c0, uint256 c1) = IAeroPositionManager(positionManager).collect(IAeroPositionManager.CollectParams({
            tokenId: tokenId, recipient: msg.sender, amount0Max: type(uint128).max, amount1Max: type(uint128).max
        }));
        emit LiquidityRemoved(tokenA, tokenB, tokenId, c0, c1);
        return (c0, c1);
    }

    function claimFees(address tokenA, address tokenB, uint256, bytes calldata data) external returns (uint256, uint256) {
        uint256 tokenId = abi.decode(data, (uint256));
        (uint256 c0, uint256 c1) = IAeroPositionManager(positionManager).collect(IAeroPositionManager.CollectParams({
            tokenId: tokenId, recipient: msg.sender, amount0Max: type(uint128).max, amount1Max: type(uint128).max
        }));
        emit FeesClaimed(tokenA, tokenB, tokenId, c0, c1);
        return (c0, c1);
    }

    function getPosition(uint256 tokenId) external view returns (address token0, address token1, int24 tickSpacing, int24 tickLower, int24 tickUpper, uint128 liquidity, uint128 tokensOwed0, uint128 tokensOwed1) {
        (, , token0, token1, tickSpacing, tickLower, tickUpper, liquidity, , , tokensOwed0, tokensOwed1) = IAeroPositionManager(positionManager).positions(tokenId);
    }

    function rescueToken(address token, uint256 amount, address to) external onlyOwner {
        IERC20(token).safeTransfer(to, amount);
    }

    receive() external payable {}
}
