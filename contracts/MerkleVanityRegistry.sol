// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract MerkleVanityRegistry is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable usdc;
    uint8 public immutable usdcDecimals;
    address public operator;
    address public treasury;
    uint256 public ethUsdPrice;

    mapping(uint8 => uint256) public priceUsd;
    mapping(address => mapping(uint8 => uint256)) public credits;
    mapping(address => mapping(uint8 => uint256)) public reserved;
    mapping(address => uint8) public activatedTier;

    event CreditPurchased(address indexed buyer, uint8 tier, uint256 amount, bool paidInEth);
    event CreditReserved(address indexed user, uint8 tier);
    event CreditReleased(address indexed user, uint8 tier);
    event WalletActivated(address indexed payer, address indexed wallet, uint8 tier);
    event OperatorUpdated(address operator);
    event TreasuryUpdated(address treasury);
    event EthUsdPriceUpdated(uint256 price);
    event PriceUpdated(uint8 tier, uint256 priceUsd);

    constructor(address _usdc, uint256 _ethUsdPrice) Ownable(msg.sender) {
        usdc = IERC20(_usdc);
        usdcDecimals = IERC20Metadata(_usdc).decimals();
        ethUsdPrice = _ethUsdPrice;
        treasury = 0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426;
        priceUsd[5] = 29;
        priceUsd[6] = 79;
        priceUsd[7] = 129;
        priceUsd[8] = 299;
    }

    function buyCreditUsdc(uint8 tier) external nonReentrant {
        uint256 price = priceUsd[tier];
        require(price > 0, "Invalid tier");
        uint256 amount = price * (10 ** usdcDecimals);
        usdc.safeTransferFrom(msg.sender, treasury, amount);
        credits[msg.sender][tier] += 1;
        emit CreditPurchased(msg.sender, tier, amount, false);
    }

    function ethRequired(uint8 tier) public view returns (uint256) {
        uint256 price = priceUsd[tier];
        require(price > 0, "Invalid tier");
        require(ethUsdPrice > 0, "Price not set");
        return (price * 1e26) / ethUsdPrice;
    }

    function buyCreditEth(uint8 tier) external payable nonReentrant {
        uint256 required = ethRequired(tier);
        require(msg.value >= required, "Insufficient ETH");
        credits[msg.sender][tier] += 1;
        emit CreditPurchased(msg.sender, tier, msg.value, true);
        (bool sent, ) = treasury.call{value: required}("");
        require(sent, "Treasury transfer failed");
        if (msg.value > required) {
            (bool ok, ) = msg.sender.call{value: msg.value - required}("");
            require(ok, "Refund failed");
        }
    }

    function reserveCredit(uint8 tier) external {
        require(credits[msg.sender][tier] > 0, "No credit");
        credits[msg.sender][tier] -= 1;
        reserved[msg.sender][tier] += 1;
        emit CreditReserved(msg.sender, tier);
    }

    function releaseCredit(uint8 tier) external {
        require(reserved[msg.sender][tier] > 0, "Nothing reserved");
        reserved[msg.sender][tier] -= 1;
        credits[msg.sender][tier] += 1;
        emit CreditReleased(msg.sender, tier);
    }

    function activateWallet(address payer, address wallet, uint8 tier) external {
        require(msg.sender == operator, "Only operator");
        require(activatedTier[wallet] == 0, "Already activated");
        if (reserved[payer][tier] > 0) {
            reserved[payer][tier] -= 1;
        } else {
            require(credits[payer][tier] > 0, "No credit");
            credits[payer][tier] -= 1;
        }
        activatedTier[wallet] = tier;
        emit WalletActivated(payer, wallet, tier);
    }

    function creditBalance(address user, uint8 tier) external view returns (uint256 available, uint256 reservedCount) {
        return (credits[user][tier], reserved[user][tier]);
    }

    function setTreasury(address _treasury) external onlyOwner {
        require(_treasury != address(0), "Zero address");
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }

    function setOperator(address _operator) external onlyOwner {
        operator = _operator;
        emit OperatorUpdated(_operator);
    }

    function setEthUsdPrice(uint256 _price) external onlyOwner {
        ethUsdPrice = _price;
        emit EthUsdPriceUpdated(_price);
    }

    function setPrice(uint8 tier, uint256 _priceUsd) external onlyOwner {
        priceUsd[tier] = _priceUsd;
        emit PriceUpdated(tier, _priceUsd);
    }

    function withdrawUsdc(address to) external onlyOwner {
        usdc.safeTransfer(to, usdc.balanceOf(address(this)));
    }

    function withdrawEth(address to) external onlyOwner {
        (bool ok, ) = to.call{value: address(this).balance}("");
        require(ok, "Withdraw failed");
    }
}



