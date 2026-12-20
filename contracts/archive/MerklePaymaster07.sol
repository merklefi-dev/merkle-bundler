// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

interface IChainlinkOracle {
    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80);
    function decimals() external view returns (uint8);
}

interface IEntryPoint {
    function depositTo(address account) external payable;
    function withdrawTo(address payable withdrawAddress, uint256 amount) external;
    function balanceOf(address account) external view returns (uint256);
}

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

contract MerklePaymasterV4 is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    error MaxCostExceeded(uint256 cost, uint256 maxCost);
    error InsufficientUSDC(uint256 balance, uint256 required);
    error InsufficientAllowance(uint256 allowance, uint256 required);
    error InvalidOraclePrice(int256 price);
    error OnlyEntryPoint(address caller);
    error DailyLimitExceeded(uint256 today, uint256 limit);
    error Blocked(address account);

    address public entryPoint;
    address public usdc;
    address public ethUsdOracle;
    address public treasury;
    address public bundler;
    uint256 public markupBps;
    uint256 public gasShareBps;
    uint256 public baseTip;
    uint256 public perActionTip;
    uint256 public maxCostUsdc;
    address public keeperBot;
    uint256 public dailyLimitUsdc;
    uint256 public spentTodayUsdc;
    uint256 public currentDay;

    mapping(address => bool) public isBlocked;

    event BlockedSet(address indexed account, bool blocked);
    event GasPaid(address indexed user, uint256 gasCostEth, uint256 usdcCharged, uint256 markupUsdc, uint256 tipEth);
    event DepositAdded(uint256 amount);
    event Withdrawn(uint256 amount, address indexed to);
    event UsdcWithdrawn(uint256 amount, address indexed to);
    event KeeperSwapRequested(uint256 usdcAmount, address indexed keeper);
    event KeeperDepositRefilled(uint256 ethAmount);

    constructor(
        address _entryPoint,
        address _usdc,
        address _ethUsdOracle,
        address _treasury,
        address _bundler
    ) Ownable(msg.sender) {
        entryPoint = _entryPoint;
        usdc = _usdc;
        ethUsdOracle = _ethUsdOracle;
        treasury = _treasury;
        bundler = _bundler;
        markupBps = 1500;
        gasShareBps = 1500;
        baseTip = 0.000005 ether;
        perActionTip = 0.0000005 ether;
        maxCostUsdc = 50 * 1e18;
        dailyLimitUsdc = 100 * 1e18;
        currentDay = block.timestamp / 1 days;
    }

    function setMarkupBps(uint256 _markupBps) external onlyOwner {
        require(_markupBps <= 5000, "Markup too high");
        markupBps = _markupBps;
    }

    function setGasShareBps(uint256 _gasShareBps) external onlyOwner {
        require(_gasShareBps <= 10000, "Gas share too high");
        gasShareBps = _gasShareBps;
    }

    function setBaseTip(uint256 _baseTip) external onlyOwner {
        baseTip = _baseTip;
    }

    function setPerActionTip(uint256 _perActionTip) external onlyOwner {
        perActionTip = _perActionTip;
    }

    function setBundler(address _bundler) external onlyOwner {
        bundler = _bundler;
    }

    function setMaxCostUsdc(uint256 _maxCostUsdc) external onlyOwner {
        maxCostUsdc = _maxCostUsdc;
    }

    function setDailyLimitUsdc(uint256 _dailyLimitUsdc) external onlyOwner {
        dailyLimitUsdc = _dailyLimitUsdc;
    }

    function setTreasury(address _treasury) external onlyOwner {
        treasury = _treasury;
    }

    function setKeeperBot(address _keeperBot) external onlyOwner {
        keeperBot = _keeperBot;
    }

    function setBlocked(address account, bool blocked) external onlyOwner {
        isBlocked[account] = blocked;
        emit BlockedSet(account, blocked);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function getEthPriceUsd() public view returns (uint256) {
        (, int256 price, , , ) = IChainlinkOracle(ethUsdOracle).latestRoundData();
        if (price <= 0) revert InvalidOraclePrice(price);
        uint8 oracleDecimals = IChainlinkOracle(ethUsdOracle).decimals();
        return uint256(price) * (10 ** (18 - oracleDecimals));
    }

    function previewBundlerTip(uint256 actionCount, uint256 estimatedGasFee) public view returns (uint256) {
        uint256 gasShare = (estimatedGasFee * gasShareBps) / 10000;
        return baseTip + gasShare + (perActionTip * actionCount);
    }

    function estimateUsdcCost(uint256 gasCostEth, uint256 actionCount, uint256 estimatedGasFee) public view returns (uint256 usdcCost, uint256 markup, uint256 tipEth) {
        tipEth = previewBundlerTip(actionCount, estimatedGasFee);
        uint256 totalEth = gasCostEth + tipEth;
        uint256 ethPrice = getEthPriceUsd();
        uint256 baseCost = (totalEth * ethPrice) / 1 ether;
        markup = (baseCost * markupBps) / 10000;
        usdcCost = baseCost + markup;
    }

    function decodePaymasterData(bytes calldata paymasterAndData) public pure returns (uint256 actionCount, uint256 estimatedGasFee) {
        if (paymasterAndData.length >= 116) {
            actionCount = uint256(bytes32(paymasterAndData[52:84]));
            estimatedGasFee = uint256(bytes32(paymasterAndData[84:116]));
        }
    }

    function validatePaymasterUserOp(
        PackedUserOperation calldata userOp,
        bytes32,
        uint256 maxCostEth
    ) external view whenNotPaused returns (bytes memory context, uint256 validationData) {
        if (msg.sender != entryPoint) revert OnlyEntryPoint(msg.sender);
        address user = userOp.sender;
        if (isBlocked[user]) revert Blocked(user);
        (uint256 actionCount, uint256 estimatedGasFee) = decodePaymasterData(userOp.paymasterAndData);
        (uint256 usdcCost, , ) = estimateUsdcCost(maxCostEth, actionCount, estimatedGasFee);
        if (usdcCost > maxCostUsdc) revert MaxCostExceeded(usdcCost, maxCostUsdc);
        uint256 balance = IERC20(usdc).balanceOf(user);
        if (balance < usdcCost) revert InsufficientUSDC(balance, usdcCost);
        uint256 allowance = IERC20(usdc).allowance(user, address(this));
        if (allowance < usdcCost) revert InsufficientAllowance(allowance, usdcCost);
        return (abi.encode(user, usdcCost, actionCount, estimatedGasFee), 0);
    }

    function postOp(
        uint8 mode,
        bytes calldata context,
        uint256 actualGasCost,
        uint256
    ) external nonReentrant whenNotPaused {
        if (msg.sender != entryPoint) revert OnlyEntryPoint(msg.sender);
        mode;
        (address user, uint256 estimatedCost, uint256 actionCount, uint256 estimatedGasFee) = abi.decode(context, (address, uint256, uint256, uint256));
        (uint256 usdcCost, uint256 markup, uint256 tipEth) = estimateUsdcCost(actualGasCost, actionCount, estimatedGasFee);
        if (usdcCost > estimatedCost) {
            usdcCost = estimatedCost;
            markup = 0;
        }
        uint256 day = block.timestamp / 1 days;
        if (day != currentDay) {
            currentDay = day;
            spentTodayUsdc = 0;
        }
        if (spentTodayUsdc + usdcCost > dailyLimitUsdc) {
            revert DailyLimitExceeded(spentTodayUsdc + usdcCost, dailyLimitUsdc);
        }
        spentTodayUsdc += usdcCost;
        IERC20(usdc).safeTransferFrom(user, address(this), usdcCost);
        if (markup > 0) {
            IERC20(usdc).safeTransfer(treasury, markup);
        }
        emit GasPaid(user, actualGasCost, usdcCost, markup, tipEth);
    }

    function deposit() external payable onlyOwner {
        IEntryPoint(entryPoint).depositTo{value: msg.value}(address(this));
        emit DepositAdded(msg.value);
    }

    function withdraw(uint256 amount, address payable to) external onlyOwner {
        IEntryPoint(entryPoint).withdrawTo(to, amount);
        emit Withdrawn(amount, to);
    }

    function withdrawUSDC(uint256 amount, address to) external onlyOwner {
        IERC20(usdc).safeTransfer(to, amount);
        emit UsdcWithdrawn(amount, to);
    }

    function keeperSwapUsdcToEth(uint256 usdcAmount) external nonReentrant {
        require(msg.sender == keeperBot || msg.sender == owner(), "Not keeper");
        require(usdcAmount > 0, "Zero amount");
        uint256 balance = IERC20(usdc).balanceOf(address(this));
        require(balance >= usdcAmount, "Insufficient USDC in paymaster");
        IERC20(usdc).safeTransfer(msg.sender, usdcAmount);
        emit KeeperSwapRequested(usdcAmount, msg.sender);
    }

    function keeperRefillDeposit() external payable {
        require(msg.sender == keeperBot || msg.sender == owner(), "Not keeper");
        require(msg.value > 0, "Zero ETH");
        IEntryPoint(entryPoint).depositTo{value: msg.value}(address(this));
        emit KeeperDepositRefilled(msg.value);
    }

    function getDeposit() external view returns (uint256) {
        return IEntryPoint(entryPoint).balanceOf(address(this));
    }

    function getUsdcBalance() external view returns (uint256) {
        return IERC20(usdc).balanceOf(address(this));
    }

    receive() external payable {}
}