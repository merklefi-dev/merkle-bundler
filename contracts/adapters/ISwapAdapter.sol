// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ISwapAdapter {
    function dexName() external view returns (string memory);
    function dexVersion() external view returns (string memory);
    function isActive() external view returns (bool);
    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external returns (uint256 amountOut);
    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline, bytes calldata data) external returns (uint256 amountOut);
}
