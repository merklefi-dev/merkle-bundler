// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

contract MerkleMockOracle is Ownable {
    int256 public price;
    uint256 public updatedAt;

    constructor(int256 initialPrice) Ownable(msg.sender) {
        price = initialPrice;
        updatedAt = block.timestamp;
    }

    function decimals() external pure returns (uint8) {
        return 8;
    }

    function setPrice(int256 newPrice) external onlyOwner {
        price = newPrice;
        updatedAt = block.timestamp;
    }

    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
        return (1, price, updatedAt, updatedAt, 1);
    }
}