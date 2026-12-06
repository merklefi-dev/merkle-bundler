pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./ISwapAdapter.sol";
import "./ILiquidityAdapter.sol";

interface IUniswapV2RouterUnified {
    function getAmountsOut(uint256 amountIn, address[] calldata path) external view returns (uint256[] memory amounts);
    function swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, address[] calldata path, address to, uint256 deadline) external returns (uint256[] memory amounts);
    function addLiquidity(address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, address to, uint256 deadline) external returns (uint256 amountA, uint256 amountB, uint256 liquidity);
    function removeLiquidity(address tokenA, address tokenB, uint256 liquidity, uint256 amountAMin, uint256 amountBMin, address to, uint256 deadline) external returns (uint256 amountA, uint256 amountB);
}

contract UniswapV2Adapter is ISwapAdapter, ILiquidityAdapter {
    using SafeERC20 for IERC20;

    address public immutable router;
    bool public active = true;

    constructor(address _router) {
        router = _router;
    }

    function dexName() external pure override(ISwapAdapter, ILiquidityAdapter) returns (string memory) {
        return "Uniswap";
    }

    function dexVersion() external pure override(ISwapAdapter, ILiquidityAdapter) returns (string memory) {
        return "V2";
    }

    function isActive() external view override(ISwapAdapter, ILiquidityAdapter) returns (bool) {
        return active;
    }

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external view returns (uint256 amountOut) {
        address[] memory path = new address[](2);
        path[0] = tokenIn;
        path[1] = tokenOut;
        try IUniswapV2RouterUnified(router).getAmountsOut(amountIn, path) returns (uint256[] memory amounts) {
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
        uint256[] memory amounts = IUniswapV2RouterUnified(router).swapExactTokensForTokens(amountIn, amountOutMin, path, msg.sender, deadline);
        return amounts[1];
    }

    function addLiquidity(
        address tokenA,
        address tokenB,
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256 amountAMin,
        uint256 amountBMin,
        uint256 deadline,
        bytes calldata
    ) external returns (uint256 amountA, uint256 amountB, uint256 liquidity) {
        IERC20(tokenA).safeTransferFrom(msg.sender, address(this), amountADesired);
        IERC20(tokenB).safeTransferFrom(msg.sender, address(this), amountBDesired);
        IERC20(tokenA).forceApprove(router, amountADesired);
        IERC20(tokenB).forceApprove(router, amountBDesired);
        (amountA, amountB, liquidity) = IUniswapV2RouterUnified(router).addLiquidity(
            tokenA, tokenB, amountADesired, amountBDesired, amountAMin, amountBMin, msg.sender, deadline
        );
        uint256 dustA = IERC20(tokenA).balanceOf(address(this));
        if (dustA > 0) IERC20(tokenA).safeTransfer(msg.sender, dustA);
        uint256 dustB = IERC20(tokenB).balanceOf(address(this));
        if (dustB > 0) IERC20(tokenB).safeTransfer(msg.sender, dustB);
        return (amountA, amountB, liquidity);
    }

    function removeLiquidity(
        address tokenA,
        address tokenB,
        uint256 liquidity,
        uint256 amountAMin,
        uint256 amountBMin,
        uint256 deadline,
        bytes calldata data
    ) external returns (uint256 amountA, uint256 amountB) {
        address pair = abi.decode(data, (address));
        IERC20(pair).safeTransferFrom(msg.sender, address(this), liquidity);
        IERC20(pair).forceApprove(router, liquidity);
        (amountA, amountB) = IUniswapV2RouterUnified(router).removeLiquidity(
            tokenA, tokenB, liquidity, amountAMin, amountBMin, msg.sender, deadline
        );
        return (amountA, amountB);
    }
}
