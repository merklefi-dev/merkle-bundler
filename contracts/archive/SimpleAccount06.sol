// SPDX-License-Identifier: GPL-3.0
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

struct UserOperation {
    address sender;
    uint256 nonce;
    bytes initCode;
    bytes callData;
    uint256 callGasLimit;
    uint256 verificationGasLimit;
    uint256 preVerificationGas;
    uint256 maxFeePerGas;
    uint256 maxPriorityFeePerGas;
    bytes paymasterAndData;
    bytes signature;
}

contract SimpleAccount06 {
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    address public owner;
    address public entryPoint;

    constructor(address _entryPoint) {
        entryPoint = _entryPoint;
    }

    function initialize(address _owner) external {
        require(owner == address(0), "Already initialized");
        owner = _owner;
    }

    function execute(address dest, uint256 value, bytes calldata func) external {
        require(msg.sender == owner || msg.sender == entryPoint, "Not owner or entrypoint");
        (bool success, bytes memory result) = dest.call{value: value}(func);
        require(success, string(result));
    }

    function validateUserOp(UserOperation calldata userOp, bytes32 userOpHash, uint256 missingAccountFunds) external returns (uint256 validationData) {
        require(msg.sender == entryPoint, "Not entrypoint");
        validationData = _validateSignature(userOp, userOpHash);
        _payPrefund(missingAccountFunds);
        return validationData;
    }

    function _validateSignature(UserOperation calldata userOp, bytes32 userOpHash) internal view returns (uint256) {
        bytes32 hash = userOpHash.toEthSignedMessageHash();
        address recovered = hash.recover(userOp.signature);
        if (recovered == owner) return 0;
        return 1;
    }

    function _payPrefund(uint256 missingAccountFunds) internal {
        if (missingAccountFunds != 0) {
            (bool success, ) = payable(msg.sender).call{value: missingAccountFunds}("");
            require(success, "Prefund failed");
        }
    }

    receive() external payable {}
}

contract SimpleAccountFactory06 {
    address public immutable entryPoint;

    constructor(address _entryPoint) {
        entryPoint = _entryPoint;
    }

    function createAccount(address owner, uint256 salt) external returns (address) {
        bytes32 saltBytes = keccak256(abi.encode(owner, salt));
        address predicted = getAddress(owner, salt);
        if (predicted.code.length > 0) return predicted;
        SimpleAccount06 account = new SimpleAccount06{salt: saltBytes}(entryPoint);
        account.initialize(owner);
        return address(account);
    }

    function getAddress(address owner, uint256 salt) public view returns (address) {
        bytes32 saltBytes = keccak256(abi.encode(owner, salt));
        bytes memory creation = abi.encodePacked(type(SimpleAccount06).creationCode, abi.encode(entryPoint));
        bytes32 hash = keccak256(abi.encodePacked(bytes1(0xff), address(this), saltBytes, keccak256(creation)));
        return address(uint160(uint256(hash)));
    }
}