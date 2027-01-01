// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

interface ICurveMetaRegistry {
    function get_coins(address pool) external view returns (address[8] memory);
    function get_lp_token(address pool) external view returns (address);
}

interface ICurvePool {
    function coins(uint256 i) external view returns (address);
    function get_dy(int128 i, int128 j, uint256 dx) external view returns (uint256);
    function exchange(int128 i, int128 j, uint256 dx, uint256 minDy, address receiver) external returns (uint256);
}

contract CurveAdapter {
    using SafeERC20 for IERC20;

    address public immutable factory;
    address public owner;
    uint256 public lastSwapOut;

    event SwapExecuted(address indexed tokenIn, address indexed tokenOut, uint256 amountIn, uint256 amountOut, address pool);
    event LiquidityAdded(address pool, uint256 amountA, uint256 amountB, uint256 liquidity);
    event LiquidityRemoved(address pool, uint256 liquidity, uint256 amountA, uint256 amountB);

    error ZeroAmount();
    error PoolNotFound();
    error Slippage();
    error NotOwner();
    error QuoteFailed();
    error SwapFailed();
    error LiquidityFailed();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address _metaRegistry) {
        factory = _metaRegistry;
        owner = msg.sender;
    }

    function dexName() external pure returns (string memory) {
        return "Curve";
    }

    function dexVersion() external pure returns (string memory) {
        return "StableSwap";
    }

    function isActive() external pure returns (bool) {
        return true;
    }

    function _coins(address pool) internal view returns (address[8] memory coins, uint256 count) {
        if (pool == address(0)) revert PoolNotFound();
        if (factory != address(0)) {
            try ICurveMetaRegistry(factory).get_coins(pool) returns (address[8] memory found) {
                coins = found;
            } catch {}
        }
        if (coins[0] == address(0)) {
            for (uint256 k = 0; k < 8; k++) {
                try ICurvePool(pool).coins(k) returns (address coin) {
                    if (coin == address(0)) break;
                    coins[k] = coin;
                } catch {
                    break;
                }
            }
        }
        for (uint256 k = 0; k < 8; k++) {
            if (coins[k] == address(0)) break;
            count++;
        }
        if (count == 0) revert PoolNotFound();
    }

    function _indices(address pool, address tokenIn, address tokenOut) internal view returns (int128 i, int128 j) {
        (address[8] memory coins, uint256 count) = _coins(pool);
        i = -1;
        j = -1;
        for (uint256 k = 0; k < count; k++) {
            if (coins[k] == tokenIn) i = int128(int256(k));
            if (coins[k] == tokenOut) j = int128(int256(k));
        }
        if (i < 0 || j < 0) revert PoolNotFound();
    }

    function getQuote(address, address, uint256) external pure returns (uint256) {
        revert QuoteFailed();
    }

    function getQuotePool(address pool, address tokenIn, address tokenOut, uint256 amountIn) external view returns (uint256) {
        (int128 i, int128 j) = _indices(pool, tokenIn, tokenOut);
        (bool ok, bytes memory ret) = pool.staticcall(abi.encodeWithSignature("get_dy(uint256,uint256,uint256)", uint256(int256(i)), uint256(int256(j)), amountIn));
        if (ok && ret.length >= 32) return abi.decode(ret, (uint256));
        return ICurvePool(pool).get_dy(i, j, amountIn);
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256, bytes calldata data) external returns (uint256) {
        if (amountIn == 0) revert ZeroAmount();
        address pool = abi.decode(data, (address));
        (int128 i, int128 j) = _indices(pool, tokenIn, tokenOut);
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenIn).forceApprove(pool, amountIn);
        uint256 before = IERC20(tokenOut).balanceOf(address(this));
        (bool ok, ) = pool.call(abi.encodeWithSignature("exchange(uint256,uint256,uint256,uint256,address)", uint256(int256(i)), uint256(int256(j)), amountIn, minOut, address(this)));
        if (!ok) (ok, ) = pool.call(abi.encodeWithSelector(ICurvePool.exchange.selector, i, j, amountIn, minOut, address(this)));
        IERC20(tokenIn).forceApprove(pool, 0);
        if (!ok) revert SwapFailed();
        uint256 out = IERC20(tokenOut).balanceOf(address(this)) - before;
        if (out < minOut) revert Slippage();
        IERC20(tokenOut).safeTransfer(msg.sender, out);
        lastSwapOut = out;
        emit SwapExecuted(tokenIn, tokenOut, amountIn, out, pool);
        return out;
    }

    function createPool(address, address, uint24, uint160) external pure returns (address) {
        revert PoolNotFound();
    }

    function _amounts(address pool, address tokenA, address tokenB, uint256 amountA, uint256 amountB) internal view returns (uint256[] memory amounts, address[8] memory coins, uint256 count) {
        (coins, count) = _coins(pool);
        amounts = new uint256[](count);
        bool foundA;
        bool foundB;
        for (uint256 k = 0; k < count; k++) {
            if (coins[k] == tokenA) {
                amounts[k] = amountA;
                foundA = true;
            }
            if (coins[k] == tokenB) {
                amounts[k] = amountB;
                foundB = true;
            }
        }
        if (!foundA || !foundB) revert PoolNotFound();
    }

    function addLiquidity(address tokenA, address tokenB, uint256 amountA, uint256 amountB, uint256, uint256, uint256, bytes calldata data) external returns (uint256, uint256, uint256) {
        if (amountA == 0 && amountB == 0) revert ZeroAmount();
        address pool = abi.decode(data, (address));
        (uint256[] memory amounts, , uint256 count) = _amounts(pool, tokenA, tokenB, amountA, amountB);
        if (amountA > 0) {
            IERC20(tokenA).safeTransferFrom(msg.sender, address(this), amountA);
            IERC20(tokenA).forceApprove(pool, amountA);
        }
        if (amountB > 0) {
            IERC20(tokenB).safeTransferFrom(msg.sender, address(this), amountB);
            IERC20(tokenB).forceApprove(pool, amountB);
        }
        uint256 lpBefore = IERC20(pool).balanceOf(address(this));
        bool ok;
        if (count == 2) {
            (ok, ) = pool.call(abi.encodeWithSignature("add_liquidity(uint256[2],uint256)", [amounts[0], amounts[1]], 0));
            if (!ok) (ok, ) = pool.call(abi.encodeWithSignature("add_liquidity(uint256[2],uint256,address)", [amounts[0], amounts[1]], 0, address(this)));
            if (!ok) (ok, ) = pool.call(abi.encodeWithSignature("add_liquidity(uint256[],uint256)", amounts, 0));
            if (!ok) (ok, ) = pool.call(abi.encodeWithSignature("add_liquidity(uint256[],uint256,address)", amounts, 0, address(this)));
        } else if (count == 3) {
            (ok, ) = pool.call(abi.encodeWithSignature("add_liquidity(uint256[3],uint256)", [amounts[0], amounts[1], amounts[2]], 0));
            if (!ok) (ok, ) = pool.call(abi.encodeWithSignature("add_liquidity(uint256[3],uint256,address)", [amounts[0], amounts[1], amounts[2]], 0, address(this)));
        } else if (count == 4) {
            (ok, ) = pool.call(abi.encodeWithSignature("add_liquidity(uint256[4],uint256)", [amounts[0], amounts[1], amounts[2], amounts[3]], 0));
            if (!ok) (ok, ) = pool.call(abi.encodeWithSignature("add_liquidity(uint256[4],uint256,address)", [amounts[0], amounts[1], amounts[2], amounts[3]], 0, address(this)));
        } else {
            (ok, ) = pool.call(abi.encodeWithSignature("add_liquidity(uint256[],uint256,address)", amounts, 0, address(this)));
        }
        if (amountA > 0) IERC20(tokenA).forceApprove(pool, 0);
        if (amountB > 0) IERC20(tokenB).forceApprove(pool, 0);
        if (!ok) revert LiquidityFailed();
        uint256 liquidity = IERC20(pool).balanceOf(address(this)) - lpBefore;
        if (liquidity > 0) IERC20(pool).safeTransfer(msg.sender, liquidity);
        uint256 dustA = IERC20(tokenA).balanceOf(address(this));
        if (dustA > 0) IERC20(tokenA).safeTransfer(msg.sender, dustA);
        uint256 dustB = IERC20(tokenB).balanceOf(address(this));
        if (dustB > 0) IERC20(tokenB).safeTransfer(msg.sender, dustB);
        emit LiquidityAdded(pool, amountA, amountB, liquidity);
        return (amountA, amountB, liquidity);
    }

    function removeLiquidity(address tokenA, address tokenB, uint256 liquidity, uint256 amountAMin, uint256 amountBMin, uint256, bytes calldata data) external returns (uint256, uint256) {
        if (liquidity == 0) revert ZeroAmount();
        address pool = abi.decode(data, (address));
        (uint256[] memory mins, , uint256 count) = _amounts(pool, tokenA, tokenB, amountAMin, amountBMin);
        IERC20(pool).safeTransferFrom(msg.sender, address(this), liquidity);
        uint256 beforeA = IERC20(tokenA).balanceOf(address(this));
        uint256 beforeB = IERC20(tokenB).balanceOf(address(this));
        bool ok;
        if (count == 2) {
            (ok, ) = pool.call(abi.encodeWithSignature("remove_liquidity(uint256,uint256[2])", liquidity, [mins[0], mins[1]]));
            if (!ok) (ok, ) = pool.call(abi.encodeWithSignature("remove_liquidity(uint256,uint256[2],address)", liquidity, [mins[0], mins[1]], address(this)));
            if (!ok) (ok, ) = pool.call(abi.encodeWithSignature("remove_liquidity(uint256,uint256[])", liquidity, mins));
            if (!ok) (ok, ) = pool.call(abi.encodeWithSignature("remove_liquidity(uint256,uint256[],address)", liquidity, mins, address(this)));
        } else if (count == 3) {
            (ok, ) = pool.call(abi.encodeWithSignature("remove_liquidity(uint256,uint256[3])", liquidity, [mins[0], mins[1], mins[2]]));
            if (!ok) (ok, ) = pool.call(abi.encodeWithSignature("remove_liquidity(uint256,uint256[3],address)", liquidity, [mins[0], mins[1], mins[2]], address(this)));
        } else if (count == 4) {
            (ok, ) = pool.call(abi.encodeWithSignature("remove_liquidity(uint256,uint256[4])", liquidity, [mins[0], mins[1], mins[2], mins[3]]));
            if (!ok) (ok, ) = pool.call(abi.encodeWithSignature("remove_liquidity(uint256,uint256[4],address)", liquidity, [mins[0], mins[1], mins[2], mins[3]], address(this)));
        } else {
            (ok, ) = pool.call(abi.encodeWithSignature("remove_liquidity(uint256,uint256[],address)", liquidity, mins, address(this)));
        }
        if (!ok) revert LiquidityFailed();
        uint256 outA = IERC20(tokenA).balanceOf(address(this)) - beforeA;
        uint256 outB = IERC20(tokenB).balanceOf(address(this)) - beforeB;
        if (outA > 0) IERC20(tokenA).safeTransfer(msg.sender, outA);
        if (outB > 0) IERC20(tokenB).safeTransfer(msg.sender, outB);
        emit LiquidityRemoved(pool, liquidity, outA, outB);
        return (outA, outB);
    }

    function claimFees(address, address, uint256, bytes calldata) external pure returns (uint256, uint256) {
        return (0, 0);
    }

    function rescueToken(address token, uint256 amount, address to) external onlyOwner {
        IERC20(token).safeTransfer(to, amount);
    }

    receive() external payable {}
}
