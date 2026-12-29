// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";

interface IAeroFactory {
    function getPool(address tokenA, address tokenB, int24 tickSpacing) external view returns (address pool);
}

interface IAeroPool {
    function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, bool unlocked);
    function liquidity() external view returns (uint128);
    function token0() external view returns (address);
    function token1() external view returns (address);
    function fee() external view returns (uint24);
    function tickSpacing() external view returns (int24);
    function swap(
        address recipient,
        bool zeroForOne,
        int256 amountSpecified,
        uint160 sqrtPriceLimitX96,
        bytes calldata data
    ) external returns (int256 amount0, int256 amount1);
}

contract AeroAdapter {
    using SafeERC20 for IERC20;

    address public immutable factory;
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

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address _factory) {
        factory = _factory;
        owner = msg.sender;
    }

    function dexName() external pure returns (string memory) {
        return "Aero";
    }

    function dexVersion() external pure returns (string memory) {
        return "Slipstream";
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
        int24[3] memory spacings = [int24(1), int24(10), int24(100)];
        for (uint256 i = 0; i < spacings.length; i++) {
            address pool = IAeroFactory(factory).getPool(tokenIn, tokenOut, spacings[i]);
            uint256 quote = _quotePool(pool, tokenIn, amountIn);
            if (quote > bestQuote) {
                bestQuote = quote;
                bestPool = pool;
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

    function rescueToken(address token, uint256 amount, address to) external onlyOwner {
        IERC20(token).safeTransfer(to, amount);
    }

    receive() external payable {}
}
