// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "../interfaces/ILendingAdapter.sol";

interface IMorphoBlue {
    struct MarketParams {
        address loanToken;
        address collateralToken;
        address oracle;
        address irm;
        uint256 lltv;
    }

    function supply(MarketParams memory marketParams, uint256 assets, uint256 shares, address onBehalf, bytes memory data) external returns (uint256, uint256);
    function supplyCollateral(MarketParams memory marketParams, uint256 assets, address onBehalf, bytes memory data) external;
    function borrow(MarketParams memory marketParams, uint256 assets, uint256 shares, address onBehalf, address receiver) external returns (uint256, uint256);
    function repay(MarketParams memory marketParams, uint256 assets, uint256 shares, address onBehalf, bytes memory data) external returns (uint256, uint256);
    function withdraw(MarketParams memory marketParams, uint256 assets, uint256 shares, address onBehalf, address receiver) external returns (uint256, uint256);
    function withdrawCollateral(MarketParams memory marketParams, uint256 assets, address onBehalf, address receiver) external;
    function position(bytes32 id, address user) external view returns (uint256 supplyShares, uint128 borrowShares, uint128 collateral);
    function market(bytes32 id) external view returns (uint128 totalSupplyAssets, uint128 totalSupplyShares, uint128 totalBorrowAssets, uint128 totalBorrowShares, uint128 lastUpdate, uint128 fee);
    function isAuthorized(address authorizer, address authorized) external view returns (bool);
}

contract MorphoAdapter is ILendingAdapter {
    using SafeERC20 for IERC20;

    IMorphoBlue public immutable morpho;
    address public owner;
    address public treasury;
    address public authorizedCaller;
    uint256 public borrowFeeBps;
    bool public active;

    uint256 public constant MAX_BORROW_FEE_BPS = 100;

    event Supplied(address indexed user, address indexed loanToken, uint256 amount);
    event CollateralSupplied(address indexed user, address indexed collateralToken, uint256 amount);
    event Borrowed(address indexed user, address indexed loanToken, uint256 amount, uint256 fee);
    event Repaid(address indexed user, address indexed loanToken, uint256 amount);
    event Withdrawn(address indexed user, address indexed loanToken, uint256 amount);
    event CollateralWithdrawn(address indexed user, address indexed collateralToken, uint256 amount);
    event ActiveUpdated(bool active);
    event TreasuryUpdated(address indexed treasury);
    event BorrowFeeUpdated(uint256 borrowFeeBps);
    event AuthorizedCallerUpdated(address indexed caller);

    error ZeroAmount();
    error ZeroAddress();
    error NotOwner();
    error NotUser();
    error Inactive();
    error NotAuthorized();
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

    constructor(address _morpho, address _treasury) {
        if (_morpho == address(0) || _treasury == address(0)) revert ZeroAddress();
        morpho = IMorphoBlue(_morpho);
        treasury = _treasury;
        borrowFeeBps = 0;
        owner = msg.sender;
        active = true;
    }

    function protocolName() external pure returns (string memory) {
        return "Morpho";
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

    function marketId(IMorphoBlue.MarketParams memory params) public pure returns (bytes32) {
        return keccak256(abi.encode(params.loanToken, params.collateralToken, params.oracle, params.irm, params.lltv));
    }

    function supply(bytes calldata data, uint256 amount, address user) external onlyUser(user) returns (uint256) {
        if (amount == 0) revert ZeroAmount();
        IMorphoBlue.MarketParams memory params = abi.decode(data, (IMorphoBlue.MarketParams));
        IERC20(params.loanToken).safeTransferFrom(msg.sender, address(this), amount);
        IERC20(params.loanToken).forceApprove(address(morpho), amount);
        (uint256 supplied, ) = morpho.supply(params, amount, 0, user, "");
        emit Supplied(user, params.loanToken, supplied);
        return supplied;
    }

    function supplyCollateral(bytes calldata data, uint256 amount, address user) external onlyUser(user) returns (uint256) {
        if (amount == 0) revert ZeroAmount();
        IMorphoBlue.MarketParams memory params = abi.decode(data, (IMorphoBlue.MarketParams));
        IERC20(params.collateralToken).safeTransferFrom(msg.sender, address(this), amount);
        IERC20(params.collateralToken).forceApprove(address(morpho), amount);
        morpho.supplyCollateral(params, amount, user, "");
        emit CollateralSupplied(user, params.collateralToken, amount);
        return amount;
    }

    function borrow(bytes calldata data, uint256 amount, address user) external onlyUser(user) returns (uint256) {
        if (amount == 0) revert ZeroAmount();
        if (!morpho.isAuthorized(user, address(this))) revert NotAuthorized();
        IMorphoBlue.MarketParams memory params = abi.decode(data, (IMorphoBlue.MarketParams));
        uint256 gross = (amount * 10000 + (10000 - borrowFeeBps) - 1) / (10000 - borrowFeeBps);
        (uint256 borrowed, ) = morpho.borrow(params, gross, 0, user, address(this));
        uint256 fee = borrowed - amount;
        if (fee > 0) IERC20(params.loanToken).safeTransfer(treasury, fee);
        uint256 net = amount;
        IERC20(params.loanToken).safeTransfer(msg.sender, net);
        emit Borrowed(user, params.loanToken, net, fee);
        return net;
    }

    function repay(bytes calldata data, uint256 amount, address user) external onlyUser(user) returns (uint256) {
        if (amount == 0) revert ZeroAmount();
        IMorphoBlue.MarketParams memory params = abi.decode(data, (IMorphoBlue.MarketParams));
        uint256 repaid;
        if (amount == type(uint256).max) {
            (, uint128 borrowShares, ) = morpho.position(marketId(params), user);
            if (borrowShares == 0) revert ZeroAmount();
            (, , uint128 totalBorrowAssets, uint128 totalBorrowShares, , ) = morpho.market(marketId(params));
            uint256 owed = (uint256(borrowShares) * uint256(totalBorrowAssets) + uint256(totalBorrowShares) - 1) / uint256(totalBorrowShares);
            uint256 pull = owed + 1;
            IERC20(params.loanToken).safeTransferFrom(msg.sender, address(this), pull);
            IERC20(params.loanToken).forceApprove(address(morpho), pull);
            (repaid, ) = morpho.repay(params, 0, borrowShares, user, "");
            uint256 dust = IERC20(params.loanToken).balanceOf(address(this));
            if (dust > 0) IERC20(params.loanToken).safeTransfer(msg.sender, dust);
        } else {
            IERC20(params.loanToken).safeTransferFrom(msg.sender, address(this), amount);
            IERC20(params.loanToken).forceApprove(address(morpho), amount);
            (repaid, ) = morpho.repay(params, amount, 0, user, "");
        }
        emit Repaid(user, params.loanToken, repaid);
        return repaid;
    }

    function withdraw(bytes calldata data, uint256 amount, address user) external onlyUser(user) returns (uint256) {
        if (amount == 0) revert ZeroAmount();
        if (!morpho.isAuthorized(user, address(this))) revert NotAuthorized();
        IMorphoBlue.MarketParams memory params = abi.decode(data, (IMorphoBlue.MarketParams));
        uint256 withdrawn;
        if (amount == type(uint256).max) {
            (uint256 supplyShares, , ) = morpho.position(marketId(params), user);
            if (supplyShares == 0) revert ZeroAmount();
            (withdrawn, ) = morpho.withdraw(params, 0, supplyShares, user, msg.sender);
        } else {
            (withdrawn, ) = morpho.withdraw(params, amount, 0, user, msg.sender);
        }
        emit Withdrawn(user, params.loanToken, withdrawn);
        return withdrawn;
    }

    function withdrawCollateral(bytes calldata data, uint256 amount, address user) external onlyUser(user) returns (uint256) {
        if (amount == 0) revert ZeroAmount();
        if (!morpho.isAuthorized(user, address(this))) revert NotAuthorized();
        IMorphoBlue.MarketParams memory params = abi.decode(data, (IMorphoBlue.MarketParams));
        uint256 withdrawn = amount;
        if (amount == type(uint256).max) {
            (, , uint128 collateral) = morpho.position(marketId(params), user);
            if (collateral == 0) revert ZeroAmount();
            withdrawn = collateral;
        }
        morpho.withdrawCollateral(params, withdrawn, user, msg.sender);
        emit CollateralWithdrawn(user, params.collateralToken, withdrawn);
        return withdrawn;
    }

    function rescueToken(address token, uint256 amount, address to) external onlyOwner {
        IERC20(token).safeTransfer(to, amount);
    }
}
