pragma solidity ^0.8.24;

import "./MerkleToken.sol";

contract MerkleTokenFactory {
    event TokenCreated(address indexed creator, address indexed token, string name, string symbol, uint256 supply);

    address[] public allTokens;
    mapping(address => address[]) public tokensByCreator;

    address public immutable treasury;
    address public owner;
    uint256 public creationFee = 0.001 ether;

    constructor(address treasury_) {
        treasury = treasury_;
        owner = msg.sender;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    function setCreationFee(uint256 newFee) external onlyOwner {
        creationFee = newFee;
    }

    function createToken(string calldata name, string calldata symbol, uint256 initialSupply, uint8 decimals_, bool mintable, string calldata logoURI) external payable returns (address) {
        require(msg.value >= creationFee, "Insufficient creation fee");
        (bool ok, ) = treasury.call{value: msg.value}("");
        require(ok, "Treasury transfer failed");

        MerkleToken token = new MerkleToken(name, symbol, initialSupply, decimals_, msg.sender, mintable, logoURI);
        address tokenAddress = address(token);
        allTokens.push(tokenAddress);
        tokensByCreator[msg.sender].push(tokenAddress);
        emit TokenCreated(msg.sender, tokenAddress, name, symbol, initialSupply);
        return tokenAddress;
    }

    function getAllTokens() external view returns (address[] memory) {
        return allTokens;
    }

    function getTokensByCreator(address creator) external view returns (address[] memory) {
        return tokensByCreator[creator];
    }

    function getTokenCount() external view returns (uint256) {
        return allTokens.length;
    }
}