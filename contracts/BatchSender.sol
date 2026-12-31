// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract BatchSender is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public feePerRecipient = 0.000005 ether;
    uint256 public feePerToken = 0.000005 ether;
    address public treasury;
    uint256 public constant MAX_TOKENS = 100;

    event BatchSent(address indexed sender, address indexed token, uint256 recipients, uint256 totalAmount, uint256 fee);
    event Swept(address indexed from, address indexed to, address indexed token, uint256 amount);
    event SweepFailed(address indexed from, address indexed to, address indexed token, uint256 amount);
    event SweepCompleted(address indexed from, address indexed to, uint256 tokens, uint256 fee);
    event FeeUpdated(uint256 feePerRecipient);
    event TokenFeeUpdated(uint256 feePerToken);
    event TreasuryUpdated(address treasury);
    event EthRefunded(address indexed to, uint256 amount);
    event EthRescued(address indexed to, uint256 amount);

    error LengthMismatch();
    error EmptyBatch();
    error InsufficientFee(uint256 required, uint256 sent);
    error ZeroAddress();
    error InvalidRecipient();
    error TooManyTokens();
    error EthAmountMismatch(uint256 required, uint256 sent);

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

        if (requiredFee > 0) {
            (bool ok, ) = treasury.call{value: requiredFee}("");
            require(ok, "fee transfer failed");
        }
        uint256 excess = msg.value - requiredFee;
        if (excess > 0) {
            (bool refunded, ) = msg.sender.call{value: excess}("");
            if (refunded) emit EthRefunded(msg.sender, excess);
        }

        emit BatchSent(msg.sender, token, len, total, requiredFee);
    }

    function sweep(address to, address[] calldata tokens, uint256[] calldata amounts) external payable nonReentrant {
        if (to == address(0) || to == msg.sender) revert InvalidRecipient();
        uint256 len = tokens.length;
        if (len == 0) revert EmptyBatch();
        if (len != amounts.length) revert LengthMismatch();
        if (len > MAX_TOKENS) revert TooManyTokens();

        uint256 ethAmount;
        for (uint256 i = 0; i < len; i++) {
            if (tokens[i] == address(0)) ethAmount += amounts[i];
        }
        uint256 fee = feePerToken * len;
        uint256 required = fee + ethAmount;
        if (msg.value < required) revert InsufficientFee(required, msg.value);
        if (msg.value > required) revert EthAmountMismatch(required, msg.value);

        if (fee > 0) {
            (bool feeOk, ) = treasury.call{value: fee}("");
            require(feeOk, "fee transfer failed");
        }

        for (uint256 i = 0; i < len; i++) {
            address token = tokens[i];
            uint256 amount = amounts[i];
            if (amount == 0) continue;

            if (token == address(0)) {
                (bool ok, ) = to.call{value: amount}("");
                if (ok) {
                    emit Swept(msg.sender, to, token, amount);
                } else {
                    emit SweepFailed(msg.sender, to, token, amount);
                    (bool refunded, ) = msg.sender.call{value: amount}("");
                    if (refunded) emit EthRefunded(msg.sender, amount);
                }
                continue;
            }

            uint256 bal = IERC20(token).balanceOf(msg.sender);
            if (amount > bal) amount = bal;
            if (amount == 0) {
                emit SweepFailed(msg.sender, to, token, 0);
                continue;
            }

            try IERC20(token).transferFrom(msg.sender, to, amount) returns (bool success) {
                if (success) emit Swept(msg.sender, to, token, amount);
                else emit SweepFailed(msg.sender, to, token, amount);
            } catch {
                emit SweepFailed(msg.sender, to, token, amount);
            }
        }

        emit SweepCompleted(msg.sender, to, len, fee);
    }

    function rescueEth(address to) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        uint256 bal = address(this).balance;
        if (bal == 0) return;
        (bool ok, ) = to.call{value: bal}("");
        require(ok, "rescue failed");
        emit EthRescued(to, bal);
    }

    function setFeePerRecipient(uint256 _feePerRecipient) external onlyOwner {
        feePerRecipient = _feePerRecipient;
        emit FeeUpdated(_feePerRecipient);
    }

    function setFeePerToken(uint256 _feePerToken) external onlyOwner {
        feePerToken = _feePerToken;
        emit TokenFeeUpdated(_feePerToken);
    }

    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }
}
