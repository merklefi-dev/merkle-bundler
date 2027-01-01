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

interface IPositionManager {
    function modifyLiquidities(bytes calldata unlockData, uint256 deadline) external payable;
    function nextTokenId() external view returns (uint256);
    function getPositionLiquidity(uint256 tokenId) external view returns (uint128);
    function getPoolAndPositionInfo(uint256 tokenId) external view returns (PoolKey memory, uint256);
    function ownerOf(uint256 tokenId) external view returns (address);
}

interface IPermit2 {
    function approve(address token, address spender, uint160 amount, uint48 expiration) external;
}

contract UniswapV4Adapter is ReentrancyGuard {
    using SafeERC20 for IERC20;

    IPoolManager public immutable poolManager;
    address public immutable stateView;
    address public immutable positionManager;
    uint256 public lastSwapOut;
    uint256 public lastMintedTokenId;

    address internal constant PERMIT2 = 0x000000000022D473030F116dDEE9F6B43aC78BA3;
    uint160 internal constant MIN_SQRT_PRICE = 4295128740;
    uint160 internal constant MAX_SQRT_PRICE = 1461446703485210103287273052203988822378723970341;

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
    error PoolNotFound();

    event SwapExecuted(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut, uint24 fee);
    event LiquidityAdded(uint256 tokenId, uint256 liquidity, uint256 amount0, uint256 amount1);
    event LiquidityRemoved(uint256 tokenId, uint256 amount0, uint256 amount1);

    constructor(address _poolManager, address _stateView, address _positionManager) {
        poolManager = IPoolManager(_poolManager);
        stateView = _stateView;
        positionManager = _positionManager;
    }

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

    function _sqrtPrice(PoolKey memory key) internal view returns (uint160) {
        bytes32 poolId = keccak256(abi.encode(key));
        (bool ok, bytes memory r) = stateView.staticcall(abi.encodeWithSignature("getSlot0(bytes32)", poolId));
        if (!ok || r.length < 32) revert PoolNotFound();
        uint160 sqrtPriceX96 = abi.decode(r, (uint160));
        if (sqrtPriceX96 == 0) revert PoolNotFound();
        return sqrtPriceX96;
    }

    function createPool(address tokenA, address tokenB, uint24 fee, uint160 sqrtPriceX96) external returns (address) {
        int24 tickSpacing = fee == 100 ? int24(1) : fee == 500 ? int24(10) : fee == 3000 ? int24(60) : fee == 10000 ? int24(200) : int24(60);
        bool aIs0 = tokenA < tokenB;
        PoolKey memory key = PoolKey({
            currency0: Currency.wrap(aIs0 ? tokenA : tokenB),
            currency1: Currency.wrap(aIs0 ? tokenB : tokenA),
            fee: fee,
            tickSpacing: tickSpacing,
            hooks: address(0)
        });
        (bool ok, ) = address(poolManager).call(abi.encodeWithSignature("initialize((address,address,uint24,int24,address),uint160)", key, sqrtPriceX96));
        if (!ok) revert PoolNotFound();
        return address(poolManager);
    }

    function addLiquidity(address tokenA, address tokenB, uint256 amountA, uint256 amountB, uint256, uint256, uint256 deadline, bytes calldata data) external nonReentrant returns (uint256, uint256, uint256) {
        if (amountA == 0 || amountB == 0) revert ZeroAmount();
        uint24 fee; int24 tickSpacing;
        if (data.length >= 64) { (fee, tickSpacing) = abi.decode(data, (uint24, int24)); }
        else { (, fee, tickSpacing) = _best(tokenA, tokenB, amountA); }
        if (fee == 0) revert InvalidFee();

        bool aIs0 = tokenA < tokenB;
        address token0 = aIs0 ? tokenA : tokenB;
        address token1 = aIs0 ? tokenB : tokenA;
        uint256 amount0 = aIs0 ? amountA : amountB;
        uint256 amount1 = aIs0 ? amountB : amountA;

        PoolKey memory key = PoolKey({
            currency0: Currency.wrap(token0),
            currency1: Currency.wrap(token1),
            fee: fee,
            tickSpacing: tickSpacing,
            hooks: address(0)
        });
        uint160 sqrtPriceX96 = _sqrtPrice(key);
        uint256 q96 = 79228162514264337593543950336;
        uint256 liq0 = Math.mulDiv(amount0, sqrtPriceX96, q96);
        uint256 liq1 = Math.mulDiv(amount1, q96, sqrtPriceX96);
        uint256 liquidity = liq0 < liq1 ? liq0 : liq1;
        if (liquidity == 0) revert ZeroAmount();

        int24 tickLower = (-887272 / tickSpacing) * tickSpacing;
        int24 tickUpper = (887272 / tickSpacing) * tickSpacing;

        IERC20(token0).safeTransferFrom(msg.sender, address(this), amount0);
        IERC20(token1).safeTransferFrom(msg.sender, address(this), amount1);
        IERC20(token0).forceApprove(PERMIT2, amount0);
        IERC20(token1).forceApprove(PERMIT2, amount1);
        IPermit2(PERMIT2).approve(token0, positionManager, uint160(amount0), uint48(block.timestamp + 3600));
        IPermit2(PERMIT2).approve(token1, positionManager, uint160(amount1), uint48(block.timestamp + 3600));

        bytes memory actions = abi.encodePacked(uint8(0x02), uint8(0x0d));
        bytes[] memory params = new bytes[](2);
        params[0] = abi.encode(key, tickLower, tickUpper, liquidity, amount0, amount1, msg.sender, bytes(""));
        params[1] = abi.encode(Currency.wrap(token0), Currency.wrap(token1));

        uint256 before0 = IERC20(token0).balanceOf(address(this));
        uint256 before1 = IERC20(token1).balanceOf(address(this));
        IPositionManager(positionManager).modifyLiquidities(
            abi.encode(actions, params),
            deadline == 0 ? block.timestamp + 3600 : deadline
        );
        lastMintedTokenId = IPositionManager(positionManager).nextTokenId() - 1;

        uint256 used0 = amount0 - (IERC20(token0).balanceOf(address(this)) - (before0 - amount0));
        uint256 used1 = amount1 - (IERC20(token1).balanceOf(address(this)) - (before1 - amount1));
        uint256 dust0 = IERC20(token0).balanceOf(address(this));
        if (dust0 > 0) IERC20(token0).safeTransfer(msg.sender, dust0);
        uint256 dust1 = IERC20(token1).balanceOf(address(this));
        if (dust1 > 0) IERC20(token1).safeTransfer(msg.sender, dust1);

        emit LiquidityAdded(lastMintedTokenId, liquidity, used0, used1);
        return (aIs0 ? used0 : used1, aIs0 ? used1 : used0, liquidity);
    }

    function _decrease(uint256 tokenId, uint256 liquidity, uint256 min0, uint256 min1, uint256 deadline, address recipient) internal returns (uint256 out0, uint256 out1) {
        (PoolKey memory key, ) = IPositionManager(positionManager).getPoolAndPositionInfo(tokenId);
        address token0 = Currency.unwrap(key.currency0);
        address token1 = Currency.unwrap(key.currency1);
        uint256 before0 = IERC20(token0).balanceOf(recipient);
        uint256 before1 = IERC20(token1).balanceOf(recipient);
        bytes memory actions = abi.encodePacked(uint8(0x01), uint8(0x11));
        bytes[] memory params = new bytes[](2);
        params[0] = abi.encode(tokenId, liquidity, min0, min1, bytes(""));
        params[1] = abi.encode(key.currency0, key.currency1, recipient);
        IPositionManager(positionManager).modifyLiquidities(
            abi.encode(actions, params),
            deadline == 0 ? block.timestamp + 3600 : deadline
        );
        out0 = IERC20(token0).balanceOf(recipient) - before0;
        out1 = IERC20(token1).balanceOf(recipient) - before1;
    }

    function removeLiquidity(address tokenA, address tokenB, uint256 liquidity, uint256 minA, uint256 minB, uint256 deadline, bytes calldata data) external nonReentrant returns (uint256, uint256) {
        uint256 tokenId = abi.decode(data, (uint256));
        uint128 posLiquidity = IPositionManager(positionManager).getPositionLiquidity(tokenId);
        if (liquidity == 0 || liquidity > posLiquidity) liquidity = posLiquidity;
        if (liquidity == 0) revert ZeroAmount();
        bool aIs0 = tokenA < tokenB;
        (uint256 out0, uint256 out1) = _decrease(tokenId, liquidity, aIs0 ? minA : minB, aIs0 ? minB : minA, deadline, msg.sender);
        emit LiquidityRemoved(tokenId, out0, out1);
        return (aIs0 ? out0 : out1, aIs0 ? out1 : out0);
    }

    function claimFees(address tokenA, address tokenB, uint256 deadline, bytes calldata data) external nonReentrant returns (uint256, uint256) {
        uint256 tokenId = abi.decode(data, (uint256));
        bool aIs0 = tokenA < tokenB;
        (uint256 out0, uint256 out1) = _decrease(tokenId, 0, 0, 0, deadline, msg.sender);
        return (aIs0 ? out0 : out1, aIs0 ? out1 : out0);
    }
}
