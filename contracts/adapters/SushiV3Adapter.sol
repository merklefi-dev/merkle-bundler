// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";

interface ISushiV3Factory {
    function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool);
}

interface ISushiV3Pool {
    function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked);
    function liquidity() external view returns (uint128);
    function token0() external view returns (address);
    function token1() external view returns (address);
    function fee() external view returns (uint24);
    function swap(
        address recipient,
        bool zeroForOne,
        int256 amountSpecified,
        uint160 sqrtPriceLimitX96,
        bytes calldata data
    ) external returns (int256 amount0, int256 amount1);
}

contract SushiV3Adapter {
    using SafeERC20 for IERC20;

    address public immutable factory;
    address public owner;
    uint256 public lastSwapOut;

    uint160 private constant MIN_SQRT_RATIO = 4295128740;
    uint160 private constant MAX_SQRT_RATIO = 1461446703485210103287273052203988822378723970341;
    uint256 private constant Q96 = 79228162514264337593543950336;

    event SwapExecuted(address indexed tokenIn, address indexed tokenOut, uint256 amountIn, uint256 amountOut, uint24 fee);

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
        return "SushiSwap";
    }

    function dexVersion() external pure returns (string memory) {
        return "V3";
    }

    function isActive() external pure returns (bool) {
        return true;
    }

    function getPool(address tokenA, address tokenB, uint24 fee) public view returns (address) {
        return ISushiV3Factory(factory).getPool(tokenA, tokenB, fee);
    }

    function _quotePool(address pool, address tokenIn, uint256 amountIn) internal view returns (uint256) {
        if (pool == address(0)) return 0;
        if (ISushiV3Pool(pool).liquidity() == 0) return 0;
        (uint160 sqrtPriceX96, , , , , , ) = ISushiV3Pool(pool).slot0();
        if (sqrtPriceX96 == 0) return 0;
        uint256 fee = ISushiV3Pool(pool).fee();
        uint256 amountAfterFee = amountIn * (1000000 - fee) / 1000000;
        uint256 liquidity = ISushiV3Pool(pool).liquidity();
        bool zeroForOne = tokenIn == ISushiV3Pool(pool).token0();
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

    function _bestPool(address tokenIn, address tokenOut, uint256 amountIn) internal view returns (address bestPool, uint24 bestFee, uint256 bestQuote) {
        uint24[4] memory fees = [uint24(100), uint24(500), uint24(3000), uint24(10000)];
        for (uint256 i = 0; i < fees.length; i++) {
            address pool = ISushiV3Factory(factory).getPool(tokenIn, tokenOut, fees[i]);
            uint256 quote = _quotePool(pool, tokenIn, amountIn);
            if (quote > bestQuote) {
                bestQuote = quote;
                bestPool = pool;
                bestFee = fees[i];
            }
        }
    }

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external view returns (uint256 amountOut) {
        (, , amountOut) = _bestPool(tokenIn, tokenOut, amountIn);
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256, bytes calldata data) external returns (uint256) {
        if (amountIn == 0) revert ZeroAmount();
        address pool;
        uint24 fee;
        if (data.length >= 32) {
            fee = abi.decode(data, (uint24));
            pool = ISushiV3Factory(factory).getPool(tokenIn, tokenOut, fee);
        } else {
            (pool, fee, ) = _bestPool(tokenIn, tokenOut, amountIn);
        }
        if (pool == address(0)) revert PoolNotFound();

        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);

        bool zeroForOne = tokenIn == ISushiV3Pool(pool).token0();
        uint160 sqrtPriceLimit = zeroForOne ? MIN_SQRT_RATIO : MAX_SQRT_RATIO;

        (int256 amount0, int256 amount1) = ISushiV3Pool(pool).swap(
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

    function uniswapV3SwapCallback(int256 amount0Delta, int256 amount1Delta, bytes calldata data) external {
        (address tokenIn, uint24 fee) = abi.decode(data, (address, uint24));
        address poolToken0 = ISushiV3Pool(msg.sender).token0();
        address poolToken1 = ISushiV3Pool(msg.sender).token1();
        address tokenOut = tokenIn == poolToken0 ? poolToken1 : poolToken0;
        if (msg.sender != ISushiV3Factory(factory).getPool(tokenIn, tokenOut, fee)) revert NotPool();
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
