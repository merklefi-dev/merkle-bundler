// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract BatchSender is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public feePerRecipient = 0.000005 ether;
    address public treasury;

    event BatchSent(address indexed sender, address indexed token, uint256 recipients, uint256 totalAmount, uint256 fee);
    event FeeUpdated(uint256 feePerRecipient);
    event TreasuryUpdated(address treasury);

    error LengthMismatch();
    error EmptyBatch();
    error InsufficientFee(uint256 required, uint256 sent);
    error ZeroAddress();

    constructor(address _treasury) Ownable(msg.sender) {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
    }

    function batchSend(address token, address[] calldata recipients, uint256[] calldata amounts) external payable nonReentrant {
        uint256 len = recipients.length;
        if (len == 0) revert EmptyBatch();
        if (len != amounts.length) revert LengthMismatch();
        uint256 requiredFee = feePerRecipient * len;
        if (msg.value < requiredFee) revert InsufficientFee(requiredFee, msg.value);

        uint256 total;
        for (uint256 i = 0; i < len; i++) {
            total += amounts[i];
        }

        IERC20 erc20 = IERC20(token);
        for (uint256 i = 0; i < len; i++) {
            erc20.safeTransferFrom(msg.sender, recipients[i], amounts[i]);
        }

        if (msg.value > 0) {
            (bool ok, ) = treasury.call{value: msg.value}("");
            require(ok, "fee transfer failed");
        }

        emit BatchSent(msg.sender, token, len, total, msg.value);
    }

    function setFeePerRecipient(uint256 _feePerRecipient) external onlyOwner {
        feePerRecipient = _feePerRecipient;
        emit FeeUpdated(_feePerRecipient);
    }

    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }
}
