pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./ISwapAdapter.sol";
import "./ILiquidityAdapter.sol";

interface ICamelotRouter {
    function getAmountsOut(uint256 amountIn, address[] calldata path) external view returns (uint256[] memory amounts);
    function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] calldata path, address to, address referrer, uint256 deadline) external returns (uint256[] memory amounts);
    function swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, address[] calldata path, address to, address referrer, uint256 deadline) external returns (uint256[] memory amounts);
}

contract CamelotV2Adapter is ISwapAdapter {
    using SafeERC20 for IERC20;

    address public immutable router;
    bool public active = true;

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
        try ICamelotRouter(router).swapExactTokensForTokens(amountIn, amountOutMin, path, msg.sender, address(0), deadline) returns (uint256[] memory amounts) {
            return amounts[1];
        } catch {
            uint256[] memory amounts2 = ICamelotRouter(router).swapExactTokensForTokensSupportingFeeOnTransferTokens(amountIn, amountOutMin, path, msg.sender, address(0), deadline);
            return amounts2[1];
        }
    }
}
