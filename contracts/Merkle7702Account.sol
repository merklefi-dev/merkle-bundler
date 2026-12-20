// SPDX-License-Identifier: GPL-3.0
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

struct PackedUserOperation {
    address sender;
    uint256 nonce;
    bytes initCode;
    bytes callData;
    bytes32 accountGasLimits;
    uint256 preVerificationGas;
    bytes32 gasFees;
    bytes paymasterAndData;
    bytes signature;
}

contract Merkle7702Account {
    using ECDSA for bytes32;

    struct Call {
        address target;
        uint256 value;
        bytes data;
    }

    bytes32 private constant DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 private constant USER_OP_TYPEHASH = keccak256(
        "UserOperation(address sender,uint256 nonce,bytes32 initCodeHash,bytes32 callDataHash,bytes32 accountGasLimits,uint256 preVerificationGas,bytes32 gasFees,bytes32 paymasterAndDataHash,address entryPoint)"
    );
    bytes32 private constant SIGNED_MESSAGE_TYPEHASH = keccak256("SignedMessage(bytes32 hash)");
    bytes4 private constant ERC1271_MAGIC = 0x1626ba7e;
    bytes4 private constant ERC1271_INVALID = 0xffffffff;

    address public immutable entryPoint;
    address public immutable self;

    constructor(address _entryPoint) {
        entryPoint = _entryPoint;
        self = address(this);
    }

    modifier onlyEntryPointOrSelf() {
        require(msg.sender == entryPoint || msg.sender == address(this), "Not entrypoint or self");
        _;
    }

    function domainSeparator() public view returns (bytes32) {
        return keccak256(
            abi.encode(
                DOMAIN_TYPEHASH,
                keccak256(bytes("Merkle7702Account")),
                keccak256(bytes("1")),
                block.chainid,
                self
            )
        );
    }

    function userOpDigest(PackedUserOperation calldata userOp) public view returns (bytes32) {
        bytes32 structHash = keccak256(
            abi.encode(
                USER_OP_TYPEHASH,
                userOp.sender,
                userOp.nonce,
                keccak256(userOp.initCode),
                keccak256(userOp.callData),
                userOp.accountGasLimits,
                userOp.preVerificationGas,
                userOp.gasFees,
                keccak256(userOp.paymasterAndData),
                entryPoint
            )
        );
        return keccak256(abi.encodePacked("\x19\x01", domainSeparator(), structHash));
    }

    function validateUserOp(
        PackedUserOperation calldata userOp,
        bytes32,
        uint256 missingAccountFunds
    ) external returns (uint256 validationData) {
        require(msg.sender == entryPoint, "Not entrypoint");
        if (userOp.sender != address(this)) return 1;
        (address recovered, ECDSA.RecoverError err, ) = userOpDigest(userOp).tryRecover(userOp.signature);
        if (err != ECDSA.RecoverError.NoError || recovered != address(this)) return 1;
        if (missingAccountFunds != 0) {
            (bool success, ) = payable(msg.sender).call{value: missingAccountFunds}("");
            require(success, "Prefund failed");
        }
        return 0;
    }

    function isValidSignature(bytes32 hash, bytes calldata signature) external view returns (bytes4) {
        bytes32 structHash = keccak256(abi.encode(SIGNED_MESSAGE_TYPEHASH, hash));
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", domainSeparator(), structHash));
        (address recovered, ECDSA.RecoverError err, ) = digest.tryRecover(signature);
        if (err != ECDSA.RecoverError.NoError || recovered != address(this)) return ERC1271_INVALID;
        return ERC1271_MAGIC;
    }

    function execute(address dest, uint256 value, bytes calldata func) external onlyEntryPointOrSelf {
        _call(dest, value, func);
    }

    function executeBatch(
        address[] calldata dest,
        uint256[] calldata value,
        bytes[] calldata func
    ) external onlyEntryPointOrSelf {
        require(dest.length == value.length && dest.length == func.length, "Length mismatch");
        for (uint256 i = 0; i < dest.length; i++) {
            _call(dest[i], value[i], func[i]);
        }
    }

    function execute(bytes32 mode, bytes calldata executionData) external onlyEntryPointOrSelf {
        bytes1 callType = mode[0];
        bytes1 execType = mode[1];
        require(execType == 0x00, "Unsupported exec type");
        if (callType == 0x00) {
            (address dest, uint256 value, bytes memory func) = abi.decode(executionData, (address, uint256, bytes));
            _call(dest, value, func);
        } else if (callType == 0x01) {
            Call[] memory calls = abi.decode(executionData, (Call[]));
            for (uint256 i = 0; i < calls.length; i++) {
                _call(calls[i].target, calls[i].value, calls[i].data);
            }
        } else {
            revert("Unsupported call type");
        }
    }

    function supportsExecutionMode(bytes32 mode) external pure returns (bool) {
        return (mode[0] == 0x00 || mode[0] == 0x01) && mode[1] == 0x00;
    }

    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return interfaceId == 0x01ffc9a7 || interfaceId == ERC1271_MAGIC;
    }

    function onERC721Received(address, address, uint256, bytes calldata) external pure returns (bytes4) {
        return this.onERC721Received.selector;
    }

    function onERC1155Received(address, address, uint256, uint256, bytes calldata) external pure returns (bytes4) {
        return this.onERC1155Received.selector;
    }

    function onERC1155BatchReceived(
        address,
        address,
        uint256[] calldata,
        uint256[] calldata,
        bytes calldata
    ) external pure returns (bytes4) {
        return this.onERC1155BatchReceived.selector;
    }

    function _call(address dest, uint256 value, bytes memory func) internal {
        (bool success, bytes memory result) = dest.call{value: value}(func);
        if (!success) {
            assembly {
                revert(add(result, 32), mload(result))
            }
        }
    }

    receive() external payable {}
}