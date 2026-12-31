// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract ArbSysMock {
    function arbBlockNumber() external view returns (uint256) {
        return block.number;
    }
    function arbChainID() external view returns (uint256) {
        return block.chainid;
    }
    function arbOSVersion() external pure returns (uint256) {
        return 51;
    }
}