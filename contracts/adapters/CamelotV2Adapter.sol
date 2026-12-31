// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "../interfaces/ISwapAdapter.sol";

interface ICamelotRouter {
    function factory() external view returns (address);
    function getAmountsOut(uint256 amountIn, address[] calldata path) external view returns (uint256[] memory amounts);
    function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] calldata path, address to, address referrer, uint256 deadline) external;
    function addLiquidity(address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, address to, uint256 deadline) external returns (uint256 amountA, uint256 amountB, uint256 liquidity);
    function removeLiquidity(address tokenA, address tokenB, uint256 liquidity, uint256 amountAMin, uint256 amountBMin, address to, uint256 deadline) external returns (uint256 amountA, uint256 amountB);
}

interface ICamelotFactory {
    function getPair(address tokenA, address tokenB) external view returns (address pair);
    function createPair(address tokenA, address tokenB) external returns (address pair);
}

contract CamelotV2Adapter is ISwapAdapter {
    using SafeERC20 for IERC20;

    address public immutable router;
    bool public active = true;

    event LiquidityAdded(address tokenA, address tokenB, uint256 amountA, uint256 amountB, uint256 liquidity);
    event LiquidityRemoved(address tokenA, address tokenB, uint256 liquidity, uint256 amountA, uint256 amountB);
    event PoolCreated(address tokenA, address tokenB, address pair);

    error ZeroAmount();
    error PairNotFound();

    constructor(address _router) {
        router = _router;
    }

    function dexName() external pure override returns (string memory) {
        return "Camelot";
    }

    function dexVersion() external pure override returns (string memory) {
        return "V2";
    }

    function isActive() external view override returns (bool) {
        return active;
    }

    function getPool(address tokenA, address tokenB, int24) external view returns (address) {
        return ICamelotFactory(ICamelotRouter(router).factory()).getPair(tokenA, tokenB);
    }

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external view returns (uint256 amountOut) {
        address[] memory path = new address[](2);
        path[0] = tokenIn;
        path[1] = tokenOut;
        try ICamelotRouter(router).getAmountsOut(amountIn, path) returns (uint256[] memory amounts) {
            return amounts[1];
        } catch {
            return 0;
        }
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline, bytes calldata) external returns (uint256 amountOut) {
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenIn).forceApprove(router, amountIn);
        address[] memory path = new address[](2);
        path[0] = tokenIn;
        path[1] = tokenOut;
        uint256 before = IERC20(tokenOut).balanceOf(msg.sender);
        ICamelotRouter(router).swapExactTokensForTokensSupportingFeeOnTransferTokens(amountIn, amountOutMin, path, msg.sender, address(0), deadline);
        amountOut = IERC20(tokenOut).balanceOf(msg.sender) - before;
    }

    function createPool(address tokenA, address tokenB, uint24, uint160) external returns (address pair) {
        ICamelotFactory factory = ICamelotFactory(ICamelotRouter(router).factory());
        pair = factory.getPair(tokenA, tokenB);
        if (pair == address(0)) {
            pair = factory.createPair(tokenA, tokenB);
            emit PoolCreated(tokenA, tokenB, pair);
        }
        return pair;
    }

    function addLiquidity(address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, uint256 deadline, bytes calldata) external returns (uint256, uint256, uint256) {
        if (amountADesired == 0 || amountBDesired == 0) revert ZeroAmount();
        IERC20(tokenA).safeTransferFrom(msg.sender, address(this), amountADesired);
        IERC20(tokenB).safeTransferFrom(msg.sender, address(this), amountBDesired);
        IERC20(tokenA).forceApprove(router, amountADesired);
        IERC20(tokenB).forceApprove(router, amountBDesired);
        (uint256 amountA, uint256 amountB, uint256 liquidity) = ICamelotRouter(router).addLiquidity(tokenA, tokenB, amountADesired, amountBDesired, amountAMin, amountBMin, msg.sender, deadline);
        uint256 dustA = IERC20(tokenA).balanceOf(address(this));
        if (dustA > 0) IERC20(tokenA).safeTransfer(msg.sender, dustA);
        uint256 dustB = IERC20(tokenB).balanceOf(address(this));
        if (dustB > 0) IERC20(tokenB).safeTransfer(msg.sender, dustB);
        emit LiquidityAdded(tokenA, tokenB, amountA, amountB, liquidity);
        return (liquidity, amountA, amountB);
    }

    function removeLiquidity(address tokenA, address tokenB, uint256 liquidity, uint256 amountAMin, uint256 amountBMin, uint256 deadline, bytes calldata) external returns (uint256, uint256) {
        if (liquidity == 0) revert ZeroAmount();
        address pair = ICamelotFactory(ICamelotRouter(router).factory()).getPair(tokenA, tokenB);
        if (pair == address(0)) revert PairNotFound();
        IERC20(pair).safeTransferFrom(msg.sender, address(this), liquidity);
        IERC20(pair).forceApprove(router, liquidity);
        (uint256 amountA, uint256 amountB) = ICamelotRouter(router).removeLiquidity(tokenA, tokenB, liquidity, amountAMin, amountBMin, msg.sender, deadline);
        emit LiquidityRemoved(tokenA, tokenB, liquidity, amountA, amountB);
        return (amountA, amountB);
    }

    function claimFees(address, address, uint256, bytes calldata) external pure returns (uint256, uint256) {
        return (0, 0);
    }
}
