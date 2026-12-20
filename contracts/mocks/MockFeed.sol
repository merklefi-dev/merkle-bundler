// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract MockFeed {
    function decimals() external pure returns (uint8) {
        return 8;
    }

    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
        return (0, 2500 * 1e8, 0, block.timestamp, 0);
    }
}