// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

type Currency is address;

struct PoolKey {
    Currency currency0;
    Currency currency1;
    uint24 fee;
    int24 tickSpacing;
    address hooks;
}

struct SwapParams {
    bool zeroForOne;
    int256 amountSpecified;
    uint160 sqrtPriceLimitX96;
}

type BalanceDelta is int256;

interface IPoolManager {
    function unlock(bytes calldata data) external returns (bytes memory);
    function swap(PoolKey memory key, SwapParams memory params, bytes calldata hookData) external returns (BalanceDelta);
    function sync(Currency currency) external;
    function settle() external payable returns (uint256);
    function take(Currency currency, address to, uint256 amount) external;
}

contract UniswapV4Adapter is ReentrancyGuard {
    using SafeERC20 for IERC20;

    IPoolManager public immutable poolManager;
    address public immutable stateView;
    uint256 public lastSwapOut;

    uint160 internal constant MIN_SQRT_PRICE = 4295128740;
    uint160 internal constant MAX_SQRT_PRICE = 1461446703485210103287273052203988822378723970342;

    struct CallbackData {
        PoolKey key;
        bool zeroForOne;
        uint256 amountIn;
        uint256 minOut;
        address recipient;
    }

    error ZeroAmount();
    error InvalidFee();
    error Slippage();
    error NotPoolManager();
    error NotSupported();

    event SwapExecuted(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut, uint24 fee);

    constructor(address _poolManager, address _stateView) { poolManager = IPoolManager(_poolManager); stateView = _stateView; }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256, bytes calldata data) external nonReentrant returns (uint256) {
        if (amountIn == 0) revert ZeroAmount();
        uint24 fee; int24 tickSpacing;
        if (data.length >= 64) { (fee, tickSpacing) = abi.decode(data, (uint24, int24)); } else { (, fee, tickSpacing) = _best(tokenIn, tokenOut, amountIn); }
        if (fee == 0) revert InvalidFee();

        bool zeroForOne = tokenIn < tokenOut;
        PoolKey memory key = PoolKey({
            currency0: Currency.wrap(zeroForOne ? tokenIn : tokenOut),
            currency1: Currency.wrap(zeroForOne ? tokenOut : tokenIn),
            fee: fee,
            tickSpacing: tickSpacing,
            hooks: address(0)
        });

        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);

        bytes memory result = poolManager.unlock(abi.encode(CallbackData(key, zeroForOne, amountIn, minOut, msg.sender)));
        uint256 out = abi.decode(result, (uint256));
        lastSwapOut = out;
        emit SwapExecuted(tokenIn, tokenOut, amountIn, out, fee);
        return out;
    }

    function unlockCallback(bytes calldata data) external returns (bytes memory) {
        if (msg.sender != address(poolManager)) revert NotPoolManager();
        CallbackData memory cb = abi.decode(data, (CallbackData));

        BalanceDelta delta = poolManager.swap(
            cb.key,
            SwapParams({
                zeroForOne: cb.zeroForOne,
                amountSpecified: -int256(cb.amountIn),
                sqrtPriceLimitX96: cb.zeroForOne ? MIN_SQRT_PRICE : MAX_SQRT_PRICE
            }),
            ""
        );

        int128 delta0 = int128(BalanceDelta.unwrap(delta) >> 128);
        int128 delta1 = int128(BalanceDelta.unwrap(delta));
        uint256 out = cb.zeroForOne ? uint256(int256(delta1)) : uint256(int256(delta0));
        if (out < cb.minOut) revert Slippage();

        Currency currencyIn = cb.zeroForOne ? cb.key.currency0 : cb.key.currency1;
        Currency currencyOut = cb.zeroForOne ? cb.key.currency1 : cb.key.currency0;

        poolManager.sync(currencyIn);
        IERC20(Currency.unwrap(currencyIn)).safeTransfer(address(poolManager), cb.amountIn);
        poolManager.settle();
        poolManager.take(currencyOut, cb.recipient, out);

        return abi.encode(out);
    }

    function dexName() external pure returns (string memory) { return "Uniswap"; }
    function dexVersion() external pure returns (string memory) { return "V4"; }
    function isActive() external pure returns (bool) { return true; }

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external view returns (uint256 best) { (best, , ) = _best(tokenIn, tokenOut, amountIn); }

    function _best(address tokenIn, address tokenOut, uint256 amountIn) internal view returns (uint256 best, uint24 bestFee, int24 bestSpacing) {
        uint24[5] memory fees = [uint24(8), 100, 500, 3000, 10000];
        int24[5] memory spacings = [int24(1), 1, 10, 60, 200];
        bool zeroForOne = tokenIn < tokenOut;
        for (uint256 i = 0; i < fees.length; i++) {
            PoolKey memory key = PoolKey({
                currency0: Currency.wrap(zeroForOne ? tokenIn : tokenOut),
                currency1: Currency.wrap(zeroForOne ? tokenOut : tokenIn),
                fee: fees[i], tickSpacing: spacings[i], hooks: address(0)
            });
            bytes32 poolId = keccak256(abi.encode(key));
            (bool ok1, bytes memory r1) = stateView.staticcall(abi.encodeWithSignature("getSlot0(bytes32)", poolId));
            (bool ok2, bytes memory r2) = stateView.staticcall(abi.encodeWithSignature("getLiquidity(bytes32)", poolId));
            if (!ok1 || !ok2 || r1.length < 32 || r2.length < 32) continue;
            uint160 sqrtPriceX96 = abi.decode(r1, (uint160));
            uint128 liquidity = abi.decode(r2, (uint128));
            if (sqrtPriceX96 == 0 || liquidity == 0) continue;
            uint256 amountAfterFee = amountIn * (1000000 - fees[i]) / 1000000;
            uint256 q96 = 79228162514264337593543950336;
            uint256 reserveIn = zeroForOne ? Math.mulDiv(liquidity, q96, sqrtPriceX96) : Math.mulDiv(liquidity, sqrtPriceX96, q96);
            uint256 reserveOut = zeroForOne ? Math.mulDiv(liquidity, sqrtPriceX96, q96) : Math.mulDiv(liquidity, q96, sqrtPriceX96);
            uint256 quote = Math.mulDiv(reserveOut, amountAfterFee, reserveIn + amountAfterFee);
            if (quote > best) { best = quote; bestFee = fees[i]; bestSpacing = spacings[i]; }
        }
    }
    function addLiquidity(address, address, uint256, uint256, uint256, uint256, uint256, bytes calldata) external pure returns (uint256, uint256, uint256) {
        revert NotSupported();
    }
}


