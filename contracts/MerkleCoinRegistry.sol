// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IOwnableToken {
    function owner() external view returns (address);
}

contract MerkleCoinRegistry {
    uint256 public importFee = 0.005 ether;
    address public treasury;
    address public owner;

    mapping(address => address) public importedBy;
    address[] public importedTokens;

    event CoinImported(address indexed token, address indexed importer, uint256 fee);
    event ImportFeeUpdated(uint256 newFee);
    event TreasuryUpdated(address newTreasury);

    error ZeroAddress();
    error NotAContract();
    error AlreadyImported();
    error NotTokenOwner(address tokenOwner);
    error InsufficientFee(uint256 required, uint256 sent);

    constructor(address treasury_) {
        if (treasury_ == address(0)) revert ZeroAddress();
        treasury = treasury_;
        owner = msg.sender;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    function importCoin(address token) external payable {
        if (token == address(0)) revert ZeroAddress();
        if (token.code.length == 0) revert NotAContract();
        if (importedBy[token] != address(0)) revert AlreadyImported();
        address tokenOwner = IOwnableToken(token).owner();
        if (tokenOwner != msg.sender) revert NotTokenOwner(tokenOwner);
        if (msg.value < importFee) revert InsufficientFee(importFee, msg.value);

        importedBy[token] = msg.sender;
        importedTokens.push(token);

        (bool ok, ) = treasury.call{value: importFee}("");
        require(ok, "Treasury transfer failed");
        if (msg.value > importFee) {
            (bool refunded, ) = msg.sender.call{value: msg.value - importFee}("");
            require(refunded, "Refund failed");
        }

        emit CoinImported(token, msg.sender, importFee);
    }

    function isImported(address token) external view returns (bool) {
        return importedBy[token] != address(0);
    }

    function getImportedTokens() external view returns (address[] memory) {
        return importedTokens;
    }

    function setImportFee(uint256 newFee) external onlyOwner {
        importFee = newFee;
        emit ImportFeeUpdated(newFee);
    }

    function setTreasury(address newTreasury) external onlyOwner {
        if (newTreasury == address(0)) revert ZeroAddress();
        treasury = newTreasury;
        emit TreasuryUpdated(newTreasury);
    }
}
