// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ILendingAdapter {
    function protocolName() external view returns (string memory);
    function isActive() external view returns (bool);
    function supply(bytes calldata data, uint256 amount, address user) external returns (uint256 supplied);
    function supplyCollateral(bytes calldata data, uint256 amount, address user) external returns (uint256 supplied);
    function borrow(bytes calldata data, uint256 amount, address user) external returns (uint256 borrowed);
    function repay(bytes calldata data, uint256 amount, address user) external returns (uint256 repaid);
    function withdraw(bytes calldata data, uint256 amount, address user) external returns (uint256 withdrawn);
    function withdrawCollateral(bytes calldata data, uint256 amount, address user) external returns (uint256 withdrawn);
}