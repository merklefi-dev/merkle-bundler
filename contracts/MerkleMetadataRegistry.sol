// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IOwnable {
    function owner() external view returns (address);
}

contract MerkleMetadataRegistry {
    struct Metadata {
        string description;
        string website;
        string twitter;
        string telegram;
    }

    mapping(address => Metadata) private _metadata;

    event MetadataUpdated(address indexed token, string description, string website, string twitter, string telegram);

    function setMetadata(address token, string calldata description, string calldata website, string calldata twitter, string calldata telegram) external {
        require(IOwnable(token).owner() == msg.sender, "Not token owner");
        _metadata[token] = Metadata(description, website, twitter, telegram);
        emit MetadataUpdated(token, description, website, twitter, telegram);
    }

    function getMetadata(address token) external view returns (string memory, string memory, string memory, string memory) {
        Metadata storage m = _metadata[token];
        return (m.description, m.website, m.twitter, m.telegram);
    }
}
