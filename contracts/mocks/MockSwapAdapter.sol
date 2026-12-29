pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "../interfaces/ISwapAdapter.sol";

contract MockSwapAdapter is ISwapAdapter {
    function dexName() external pure override returns (string memory) {
        return "MockSwap";
    }

    function dexVersion() external pure override returns (string memory) {
        return "V1";
    }

    function isActive() external pure override returns (bool) {
        return true;
    }

    function getQuote(address, address, uint256 amountIn) external pure override returns (uint256) {
        return amountIn;
    }

    function swap(
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 amountOutMin,
        uint256,
        bytes calldata
    ) external override returns (uint256 amountOut) {
        IERC20(tokenIn).transferFrom(msg.sender, address(this), amountIn);
        amountOut = amountIn;
        require(amountOut >= amountOutMin, "Slippage too high");
        IERC20(tokenOut).transfer(msg.sender, amountOut);
        return amountOut;
    }
}
