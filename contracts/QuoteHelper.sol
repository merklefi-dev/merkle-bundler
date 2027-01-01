// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IPool {
    function swap(address recipient, bool zeroForOne, int256 amountSpecified, uint160 sqrtPriceLimitX96, bytes calldata data) external returns (int256 amount0, int256 amount1);
}

contract QuoteHelper {
    function quote(address pool, bool zeroForOne, uint256 amountIn) external returns (uint256 amountOut) {
        uint160 limit = zeroForOne ? 4295128740 : 1461446703485210103287273052203988822378723970341;
        try IPool(pool).swap(address(this), zeroForOne, int256(amountIn), limit, "") returns (int256 a0, int256 a1) {
            amountOut = uint256(zeroForOne ? -a1 : -a0);
        } catch (bytes memory reason) {
            if (reason.length == 32) {
                amountOut = abi.decode(reason, (uint256));
            } else {
                amountOut = 0;
            }
        }
    }

    function uniswapV3SwapCallback(int256 amount0Delta, int256 amount1Delta, bytes calldata) external pure {
        uint256 out = amount0Delta < 0 ? uint256(-amount0Delta) : uint256(-amount1Delta);
        assembly {
            mstore(0, out)
            revert(0, 32)
        }
    }

    function algebraSwapCallback(int256 amount0Delta, int256 amount1Delta, bytes calldata) external pure {
        uint256 out = amount0Delta < 0 ? uint256(-amount0Delta) : uint256(-amount1Delta);
        assembly {
            mstore(0, out)
            revert(0, 32)
        }
    }
    function pancakeV3SwapCallback(int256 amount0Delta, int256 amount1Delta, bytes calldata) external pure {
        uint256 out = amount0Delta < 0 ? uint256(-amount0Delta) : uint256(-amount1Delta);
        assembly {
            mstore(0, out)
            revert(0, 32)
        }
    }

    function swapCallback(int256 amount0Delta, int256 amount1Delta, bytes calldata) external pure {
        uint256 out = amount0Delta < 0 ? uint256(-amount0Delta) : uint256(-amount1Delta);
        assembly {
            mstore(0, out)
            revert(0, 32)
        }
    }
}