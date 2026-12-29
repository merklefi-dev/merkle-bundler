// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ILiquidityAdapter {
    function dexName() external view returns (string memory);
    function dexVersion() external view returns (string memory);
    function isActive() external view returns (bool);
    function addLiquidity(
        address tokenA,
        address tokenB,
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256 amountAMin,
        uint256 amountBMin,
        uint256 deadline,
        bytes calldata data
    ) external returns (uint256 amountA, uint256 amountB, uint256 liquidity);
    function removeLiquidity(
        address tokenA,
        address tokenB,
        uint256 liquidity,
        uint256 amountAMin,
        uint256 amountBMin,
        uint256 deadline,
        bytes calldata data
    ) external returns (uint256 amountA, uint256 amountB);
}
