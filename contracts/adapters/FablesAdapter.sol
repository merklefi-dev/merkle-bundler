// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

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

interface IWETH {
    function deposit() external payable;
    function withdraw(uint256 amount) external;
}

interface IPositionManager {
    function modifyLiquidities(bytes calldata unlockData, uint256 deadline) external payable;
    function nextTokenId() external view returns (uint256);
    function getPositionLiquidity(uint256 tokenId) external view returns (uint128);
    function getPoolAndPositionInfo(uint256 tokenId) external view returns (PoolKey memory, uint256);
}

interface IPermit2 {
    function approve(address token, address spender, uint160 amount, uint48 expiration) external;
}

interface IFablesHook {
    function currentFee(bytes32 poolId, bool zeroForOne) external view returns (uint24);
}

contract FablesAdapter is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    IPoolManager public immutable poolManager;
    address public immutable stateView;
    address public immutable weth;
    address public immutable positionManager;
    uint256 public lastSwapOut;
    uint256 public lastMintedTokenId;
    address internal constant PERMIT2 = 0x000000000022D473030F116dDEE9F6B43aC78BA3;

    uint24 internal constant DYNAMIC_FEE = 8388608;
    uint160 internal constant MIN_SQRT_PRICE = 4295128740;
    uint160 internal constant MAX_SQRT_PRICE = 1461446703485210103287273052203988822378723970341;

    mapping(bytes32 => address) public hookOf;
    mapping(bytes32 => int24) public spacingOf;
    mapping(bytes32 => bool) public nativeOf;

    struct CallbackData {
        PoolKey key;
        bool zeroForOne;
        uint256 amountIn;
        uint256 minOut;
        address recipient;
        bool nativeIn;
        bool nativeOut;
    }

    error ZeroAmount();
    error Slippage();
    error NotPoolManager();
    error PoolNotRegistered();
    error NotSupported();

    event SwapExecuted(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut);
    event PoolRegistered(address token0, address token1, address hook, int24 tickSpacing, bool native);

    constructor(address _poolManager, address _stateView, address _weth, address _positionManager) Ownable(msg.sender) {
        poolManager = IPoolManager(_poolManager);
        stateView = _stateView;
        weth = _weth;
        positionManager = _positionManager;
    }

    receive() external payable {}

    function _pairHash(address a, address b) internal pure returns (bytes32) {
        return a < b ? keccak256(abi.encode(a, b)) : keccak256(abi.encode(b, a));
    }

    function registerPool(address token0, address token1, address hook, int24 tickSpacing, bool native) external onlyOwner {
        bytes32 h = _pairHash(token0, token1);
        hookOf[h] = hook;
        spacingOf[h] = tickSpacing;
        nativeOf[h] = native;
        emit PoolRegistered(token0, token1, hook, tickSpacing, native);
    }

    function _key(address tokenIn, address tokenOut) internal view returns (PoolKey memory key, bool zeroForOne, bool native) {
        bytes32 h = _pairHash(tokenIn, tokenOut);
        address hook = hookOf[h];
        if (hook == address(0)) revert PoolNotRegistered();
        native = nativeOf[h];
        address t0 = tokenIn < tokenOut ? tokenIn : tokenOut;
        address t1 = tokenIn < tokenOut ? tokenOut : tokenIn;
        zeroForOne = tokenIn == t0;
        if (native && t0 == weth) t0 = address(0);
        if (native && t1 == weth) t1 = address(0);
        if (t1 < t0) {
            address tmp = t0;
            t0 = t1;
            t1 = tmp;
            zeroForOne = !zeroForOne;
        }
        key = PoolKey({
            currency0: Currency.wrap(t0),
            currency1: Currency.wrap(t1),
            fee: DYNAMIC_FEE,
            tickSpacing: spacingOf[h],
            hooks: hook
        });
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256, bytes calldata) external nonReentrant returns (uint256) {
        if (amountIn == 0) revert ZeroAmount();
        (PoolKey memory key, bool zeroForOne, bool native) = _key(tokenIn, tokenOut);
        bool nativeIn = native && tokenIn == weth;
        bool nativeOut = native && tokenOut == weth;

        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        if (nativeIn) IWETH(weth).withdraw(amountIn);

        bytes memory result = poolManager.unlock(abi.encode(CallbackData(key, zeroForOne, amountIn, minOut, msg.sender, nativeIn, nativeOut)));
        uint256 out = abi.decode(result, (uint256));
        lastSwapOut = out;
        emit SwapExecuted(tokenIn, tokenOut, amountIn, out);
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

        if (cb.nativeIn) {
            poolManager.settle{value: cb.amountIn}();
        } else {
            poolManager.sync(currencyIn);
            IERC20(Currency.unwrap(currencyIn)).safeTransfer(address(poolManager), cb.amountIn);
            poolManager.settle();
        }

        if (cb.nativeOut) {
            poolManager.take(currencyOut, address(this), out);
            IWETH(weth).deposit{value: out}();
            IERC20(weth).safeTransfer(cb.recipient, out);
        } else {
            poolManager.take(currencyOut, cb.recipient, out);
        }

        return abi.encode(out);
    }

    function dexName() external pure returns (string memory) { return "Fables"; }
    function dexVersion() external pure returns (string memory) { return "V4"; }
    function isActive() external pure returns (bool) { return true; }

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external view returns (uint256) {
        (PoolKey memory key, bool zeroForOne, ) = _key(tokenIn, tokenOut);
        bytes32 poolId = keccak256(abi.encode(key));
        (bool ok1, bytes memory r1) = stateView.staticcall(abi.encodeWithSignature("getSlot0(bytes32)", poolId));
        (bool ok2, bytes memory r2) = stateView.staticcall(abi.encodeWithSignature("getLiquidity(bytes32)", poolId));
        if (!ok1 || !ok2 || r1.length < 32 || r2.length < 32) return 0;
        uint160 sqrtPriceX96 = abi.decode(r1, (uint160));
        uint128 liquidity = abi.decode(r2, (uint128));
        if (sqrtPriceX96 == 0 || liquidity == 0) return 0;
        uint24 fee = 0;
        try IFablesHook(key.hooks).currentFee(poolId, zeroForOne) returns (uint24 f) { fee = f; } catch {}
        uint256 amountAfterFee = amountIn * (1000000 - fee) / 1000000;
        uint256 q96 = 79228162514264337593543950336;
        uint256 reserveIn = zeroForOne ? Math.mulDiv(liquidity, q96, sqrtPriceX96) : Math.mulDiv(liquidity, sqrtPriceX96, q96);
        uint256 reserveOut = zeroForOne ? Math.mulDiv(liquidity, sqrtPriceX96, q96) : Math.mulDiv(liquidity, q96, sqrtPriceX96);
        return Math.mulDiv(reserveOut, amountAfterFee, reserveIn + amountAfterFee);
    }

    function _sqrtPrice(PoolKey memory key) internal view returns (uint160) {
        bytes32 poolId = keccak256(abi.encode(key));
        (bool ok, bytes memory r) = stateView.staticcall(abi.encodeWithSignature("getSlot0(bytes32)", poolId));
        if (!ok || r.length < 32) revert PoolNotRegistered();
        uint160 sqrtPriceX96 = abi.decode(r, (uint160));
        if (sqrtPriceX96 == 0) revert PoolNotRegistered();
        return sqrtPriceX96;
    }

    function addLiquidity(address tokenA, address tokenB, uint256 amountA, uint256 amountB, uint256, uint256, uint256 deadline, bytes calldata) external nonReentrant returns (uint256, uint256, uint256) {
        if (amountA == 0 || amountB == 0) revert ZeroAmount();
        (PoolKey memory key, bool aIs0, bool native) = _key(tokenA, tokenB);
        address token0 = Currency.unwrap(key.currency0);
        address token1 = Currency.unwrap(key.currency1);
        uint256 amount0 = aIs0 ? amountA : amountB;
        uint256 amount1 = aIs0 ? amountB : amountA;
        uint160 sqrtPriceX96 = _sqrtPrice(key);
        uint256 q96 = 79228162514264337593543950336;
        uint256 liq0 = Math.mulDiv(amount0, sqrtPriceX96, q96);
        uint256 liq1 = Math.mulDiv(amount1, q96, sqrtPriceX96);
        uint256 liquidity = liq0 < liq1 ? liq0 : liq1;
        if (liquidity == 0) revert ZeroAmount();
        int24 tickSpacing = key.tickSpacing;
        int24 tickLower = (-887272 / tickSpacing) * tickSpacing;
        int24 tickUpper = (887272 / tickSpacing) * tickSpacing;
        IERC20(tokenA).safeTransferFrom(msg.sender, address(this), amountA);
        IERC20(tokenB).safeTransferFrom(msg.sender, address(this), amountB);
        uint256 ethValue = 0;
        if (native) {
            uint256 wethAmt = tokenA == weth ? amountA : amountB;
            IWETH(weth).withdraw(wethAmt);
            ethValue = wethAmt;
        }
        if (token0 != address(0)) {
            IERC20(token0).forceApprove(PERMIT2, amount0);
            IPermit2(PERMIT2).approve(token0, positionManager, uint160(amount0), uint48(block.timestamp + 3600));
        }
        if (token1 != address(0)) {
            IERC20(token1).forceApprove(PERMIT2, amount1);
            IPermit2(PERMIT2).approve(token1, positionManager, uint160(amount1), uint48(block.timestamp + 3600));
        }
        bytes memory actions = abi.encodePacked(uint8(0x02), uint8(0x0d));
        bytes[] memory params = new bytes[](2);
        params[0] = abi.encode(key, tickLower, tickUpper, liquidity, amount0, amount1, msg.sender, bytes(""));
        params[1] = abi.encode(key.currency0, key.currency1);
        IPositionManager(positionManager).modifyLiquidities{value: ethValue}(
            abi.encode(actions, params),
            deadline == 0 ? block.timestamp + 3600 : deadline
        );
        lastMintedTokenId = IPositionManager(positionManager).nextTokenId() - 1;
        if (address(this).balance > 0) {
            uint256 dustEth = address(this).balance;
            IWETH(weth).deposit{value: dustEth}();
            IERC20(weth).safeTransfer(msg.sender, dustEth);
        }
        address other = tokenA == weth ? tokenB : tokenA;
        uint256 dustOther = IERC20(other).balanceOf(address(this));
        if (dustOther > 0) IERC20(other).safeTransfer(msg.sender, dustOther);
        return (liquidity, amountA, amountB);
    }

    function _decrease(address tokenA, address tokenB, uint256 tokenId, uint256 liquidity, uint256 deadline) internal returns (uint256 outA, uint256 outB) {
        (PoolKey memory key, bool aIs0, bool native) = _key(tokenA, tokenB);
        address token0 = Currency.unwrap(key.currency0);
        address token1 = Currency.unwrap(key.currency1);
        uint256 ethBefore = address(this).balance;
        uint256 bal0Before = token0 == address(0) ? 0 : IERC20(token0).balanceOf(address(this));
        uint256 bal1Before = token1 == address(0) ? 0 : IERC20(token1).balanceOf(address(this));
        bytes memory actions = abi.encodePacked(uint8(0x01), uint8(0x11));
        bytes[] memory params = new bytes[](2);
        params[0] = abi.encode(tokenId, liquidity, uint256(0), uint256(0), bytes(""));
        params[1] = abi.encode(key.currency0, key.currency1, address(this));
        IPositionManager(positionManager).modifyLiquidities(
            abi.encode(actions, params),
            deadline == 0 ? block.timestamp + 3600 : deadline
        );
        uint256 out0 = token0 == address(0) ? address(this).balance - ethBefore : IERC20(token0).balanceOf(address(this)) - bal0Before;
        uint256 out1 = token1 == address(0) ? address(this).balance - ethBefore : IERC20(token1).balanceOf(address(this)) - bal1Before;
        if (native) {
            uint256 ethOut = token0 == address(0) ? out0 : out1;
            if (ethOut > 0) {
                IWETH(weth).deposit{value: ethOut}();
                IERC20(weth).safeTransfer(msg.sender, ethOut);
            }
            address other = tokenA == weth ? tokenB : tokenA;
            uint256 otherOut = tokenA == weth ? (aIs0 ? out1 : out0) : (aIs0 ? out0 : out1);
            if (otherOut > 0) IERC20(other).safeTransfer(msg.sender, otherOut);
        } else {
            if (out0 > 0) IERC20(token0).safeTransfer(msg.sender, out0);
            if (out1 > 0) IERC20(token1).safeTransfer(msg.sender, out1);
        }
        outA = aIs0 ? out0 : out1;
        outB = aIs0 ? out1 : out0;
    }

    function removeLiquidity(address tokenA, address tokenB, uint256 liquidity, uint256, uint256, uint256 deadline, bytes calldata data) external nonReentrant returns (uint256, uint256) {
        uint256 tokenId = abi.decode(data, (uint256));
        uint128 posLiquidity = IPositionManager(positionManager).getPositionLiquidity(tokenId);
        if (liquidity == 0 || liquidity > posLiquidity) liquidity = posLiquidity;
        if (liquidity == 0) revert ZeroAmount();
        return _decrease(tokenA, tokenB, tokenId, liquidity, deadline);
    }

    function claimFees(address tokenA, address tokenB, uint256 deadline, bytes calldata data) external nonReentrant returns (uint256, uint256) {
        uint256 tokenId = abi.decode(data, (uint256));
        return _decrease(tokenA, tokenB, tokenId, 0, deadline);
    }
}
