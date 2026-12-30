// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "../interfaces/ILendingAdapter.sol";

interface IAavePool {
    struct ReserveData {
        uint256 configuration;
        uint128 liquidityIndex;
        uint128 currentLiquidityRate;
        uint128 variableBorrowIndex;
        uint128 currentVariableBorrowRate;
        uint128 currentStableBorrowRate;
        uint40 lastUpdateTimestamp;
        uint16 id;
        address aTokenAddress;
        address stableDebtTokenAddress;
        address variableDebtTokenAddress;
        address interestRateStrategyAddress;
        uint128 accruedToTreasury;
        uint128 unbacked;
        uint128 isolationModeTotalDebt;
    }

    function supply(address asset, uint256 amount, address onBehalfOf, uint16 referralCode) external;
    function withdraw(address asset, uint256 amount, address to) external returns (uint256);
    function borrow(address asset, uint256 amount, uint256 interestRateMode, uint16 referralCode, address onBehalfOf) external;
    function repay(address asset, uint256 amount, uint256 interestRateMode, address onBehalfOf) external returns (uint256);
    function getReserveData(address asset) external view returns (ReserveData memory);
    function getReservesList() external view returns (address[] memory);
    function setUserUseReserveAsCollateral(address asset, bool useAsCollateral) external;
}

contract AaveAdapter is ILendingAdapter {
    using SafeERC20 for IERC20;

    IAavePool public immutable pool;
    address public owner;
    address public treasury;
    address public authorizedCaller;
    uint256 public borrowFeeBps;
    bool public active;

    uint256 public constant MAX_BORROW_FEE_BPS = 100;
    uint256 public constant VARIABLE_RATE = 2;

    event Supplied(address indexed user, address indexed asset, uint256 amount);
    event CollateralSupplied(address indexed user, address indexed asset, uint256 amount);
    event Borrowed(address indexed user, address indexed asset, uint256 amount, uint256 fee);
    event Repaid(address indexed user, address indexed asset, uint256 amount);
    event Withdrawn(address indexed user, address indexed asset, uint256 amount);
    event CollateralWithdrawn(address indexed user, address indexed asset, uint256 amount);
    event ActiveUpdated(bool active);
    event TreasuryUpdated(address indexed treasury);
    event BorrowFeeUpdated(uint256 borrowFeeBps);
    event AuthorizedCallerUpdated(address indexed caller);

    error ZeroAmount();
    error ZeroAddress();
    error NotOwner();
    error NotUser();
    error Inactive();
    error FeeTooHigh();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyUser(address user) {
        if (msg.sender != user && msg.sender != authorizedCaller) revert NotUser();
        if (!active) revert Inactive();
        _;
    }

    constructor(address _pool, address _treasury) {
        if (_pool == address(0) || _treasury == address(0)) revert ZeroAddress();
        pool = IAavePool(_pool);
        treasury = _treasury;
        borrowFeeBps = 0;
        owner = msg.sender;
        active = true;
    }

    function protocolName() external pure returns (string memory) {
        return "Aave";
    }

    function isActive() external view returns (bool) {
        return active;
    }

    function setActive(bool _active) external onlyOwner {
        active = _active;
        emit ActiveUpdated(_active);
    }

    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }

    function setBorrowFeeBps(uint256 _borrowFeeBps) external onlyOwner {
        if (_borrowFeeBps > MAX_BORROW_FEE_BPS) revert FeeTooHigh();
        borrowFeeBps = _borrowFeeBps;
        emit BorrowFeeUpdated(_borrowFeeBps);
    }

    function setAuthorizedCaller(address _caller) external onlyOwner {
        authorizedCaller = _caller;
        emit AuthorizedCallerUpdated(_caller);
    }

    function supply(bytes calldata data, uint256 amount, address user) external onlyUser(user) returns (uint256) {
        return _supply(data, amount, user, false);
    }

    function supplyCollateral(bytes calldata data, uint256 amount, address user) external onlyUser(user) returns (uint256) {
        return _supply(data, amount, user, true);
    }

    function _supply(bytes calldata data, uint256 amount, address user, bool collateral) internal returns (uint256) {
        if (amount == 0) revert ZeroAmount();
        address asset = abi.decode(data, (address));
        IERC20(asset).safeTransferFrom(msg.sender, address(this), amount);
        IERC20(asset).forceApprove(address(pool), amount);
        pool.supply(asset, amount, user, 0);
        if (collateral) emit CollateralSupplied(user, asset, amount);
        else emit Supplied(user, asset, amount);
        return amount;
    }

    function borrow(bytes calldata data, uint256 amount, address user) external onlyUser(user) returns (uint256) {
        if (amount == 0) revert ZeroAmount();
        address asset = abi.decode(data, (address));
        pool.borrow(asset, amount, VARIABLE_RATE, 0, user);
        uint256 fee = (amount * borrowFeeBps) / 10000;
        if (fee > 0) IERC20(asset).safeTransfer(treasury, fee);
        IERC20(asset).safeTransfer(user, amount - fee);
        emit Borrowed(user, asset, amount, fee);
        return amount - fee;
    }

    function repay(bytes calldata data, uint256 amount, address user) external onlyUser(user) returns (uint256) {
        if (amount == 0) revert ZeroAmount();
        address asset = abi.decode(data, (address));
        IERC20(asset).safeTransferFrom(msg.sender, address(this), amount);
        IERC20(asset).forceApprove(address(pool), amount);
        uint256 repaid = pool.repay(asset, amount, VARIABLE_RATE, user);
        if (repaid < amount) IERC20(asset).safeTransfer(msg.sender, amount - repaid);
        emit Repaid(user, asset, repaid);
        return repaid;
    }

    function withdraw(bytes calldata data, uint256 amount, address user) external onlyUser(user) returns (uint256) {
        return _withdraw(data, amount, user, false);
    }

    function withdrawCollateral(bytes calldata data, uint256 amount, address user) external onlyUser(user) returns (uint256) {
        return _withdraw(data, amount, user, true);
    }

    function _withdraw(bytes calldata data, uint256 amount, address user, bool collateral) internal returns (uint256) {
        if (amount == 0) revert ZeroAmount();
        address asset = abi.decode(data, (address));
        address aToken = pool.getReserveData(asset).aTokenAddress;
        uint256 pull = amount == type(uint256).max ? IERC20(aToken).balanceOf(user) : amount;
        IERC20(aToken).safeTransferFrom(user, address(this), pull);
        pool.setUserUseReserveAsCollateral(asset, true);
        uint256 withdrawn = pool.withdraw(asset, amount, user);
        if (collateral) emit CollateralWithdrawn(user, asset, withdrawn);
        else emit Withdrawn(user, asset, withdrawn);
        return withdrawn;
    }

    function rescueToken(address token, uint256 amount, address to) external onlyOwner {
        IERC20(token).safeTransfer(to, amount);
    }
}
