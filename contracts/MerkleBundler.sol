// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";
import "./interfaces/ISwapAdapter.sol";
import "./interfaces/ILiquidityAdapter.sol";
import "./interfaces/ILendingAdapter.sol";

interface IWETH {
    function deposit() external payable;
    function withdraw(uint256 amount) external;
}

interface IAdapterWithLastToken {
    function lastMintedTokenId() external view returns (uint256);
}

interface IAdapterWithPositionManager {
    function positionManager() external view returns (address);
}

interface INonfungiblePositionManager {
    function approve(address to, uint256 tokenId) external;
    function ownerOf(uint256 tokenId) external view returns (address);
    function transferFrom(address from, address to, uint256 tokenId) external;
}

interface IClaimFeesAdapter {
    function claimFees(address tokenA, address tokenB, uint256 deadline, bytes calldata data) external returns (uint256 amountA, uint256 amountB);
}

interface IRewardsAdapter {
    function claimRewards(address user, bytes calldata data) external returns (address token, uint256 amount);
}

interface ICreatePoolAdapter {
    function createPool(address tokenA, address tokenB, uint24 fee, uint160 sqrtPriceX96) external returns (address pool);
}

interface IVault {
    function asset() external view returns (address);
    function deposit(uint256 assets, address receiver) external returns (uint256 shares);
    function redeem(uint256 shares, address receiver, address owner) external returns (uint256 assets);
    function previewDeposit(uint256 assets) external view returns (uint256 shares);
    function previewRedeem(uint256 shares, address receiver, address owner) external view returns (uint256 assets);
}

interface IOwnableToken {
    function transferOwnership(address newOwner) external;
}

interface ITokenFactory {
    function createToken(string calldata name, string calldata symbol, uint256 initialSupply, uint8 decimals_, bool mintable, string calldata logoURI) external payable returns (address token);
}

contract MerkleBundler is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    error MaxActionsExceeded(uint256 count, uint256 max);
    error NoUserActions();
    error TipBelowMinimum(uint256 provided, uint256 minimum);
    error AdapterNotRegistered(address adapter);
    error ActionFailedInAtomicBundle(uint256 index);
    error LiquidityConflict();
    error TipTransferFailed();
    error RefundFailed();
    error FactoryNotSet();
    error CreateFeeBelowMinimum(uint256 provided, uint256 minimum);

    uint8 public constant ACTION_SEND = 0;
    uint8 public constant ACTION_SWAP = 1;
    uint8 public constant ACTION_ADD_LIQUIDITY = 2;
    uint8 public constant ACTION_REMOVE_LIQUIDITY = 3;
    uint8 public constant ACTION_WRAP = 4;
    uint8 public constant ACTION_UNWRAP = 5;
    uint8 public constant ACTION_PULL = 6;
    uint8 public constant ACTION_CREATE_POOL = 7;
    uint8 public constant ACTION_DEPOSIT_VAULT = 8;
    uint8 public constant ACTION_WITHDRAW_VAULT = 9;
    uint8 public constant ACTION_CREATE_TOKEN = 10;
    uint8 public constant ACTION_SUPPLY = 11;
    uint8 public constant ACTION_SUPPLY_COLLATERAL = 12;
    uint8 public constant ACTION_BORROW = 13;
    uint8 public constant ACTION_REPAY = 14;
    uint8 public constant ACTION_WITHDRAW_LENDING = 15;
    uint8 public constant ACTION_WITHDRAW_COLLATERAL = 16;
    uint8 public constant ACTION_CLAIM_FEES = 17;
    uint8 public constant ACTION_CLAIM_REWARDS = 18;

    uint256 public constant ALL = type(uint256).max;
    uint256 public constant LAST_TOKEN = 0;
    uint256 public constant MAX_USER_ACTIONS = 7;
    uint256 public constant BPS_DENOMINATOR = 10000;

    address public constant NEW_TOKEN = address(0x0000000000000000000000000000000000000001);

    address public weth;
    address public treasury;
    uint256 public minTip;
    uint256 public baseTip;
    uint256 public perActionTip;
    uint256 public gasShareBps;
    address public tokenFactory;
    uint256 public createTokenFee;

    address[] public adapters;
    mapping(address => bool) public isAdapter;
    mapping(address => string) public adapterName;

    uint256 private _lastTokenId;
    uint256 private _lastAmountOut;
    uint256 private _tipReserved;
    uint256 private _feeReserved;
    address private _lastCreatedToken;
    address private _lastCreatedPool;

    address[] private _touchedTokens;
    mapping(address => bool) private _isTouched;
    mapping(address => uint256) private _startBalance;

    event BundleExecuted(address indexed user, uint256 actionsCount, bool atomic);
    event ActionFailed(uint256 indexed index, uint8 actionType);
    event BundleExecutedWithTip(address indexed user, uint256 actionsCount, bool atomic, uint256 tipPaid);
    event MinTipUpdated(uint256 oldMinTip, uint256 newMinTip);
    event BaseTipUpdated(uint256 oldBaseTip, uint256 newBaseTip);
    event PerActionTipUpdated(uint256 oldPerActionTip, uint256 newPerActionTip);
    event GasShareUpdated(uint256 oldGasShareBps, uint256 newGasShareBps);
    event AdapterAdded(address indexed adapter, string name);
    event AdapterRemoved(address indexed adapter);
    event TokenFactoryUpdated(address indexed oldFactory, address indexed newFactory);
    event CreateTokenFeeUpdated(uint256 oldFee, uint256 newFee);
    event TokenCreated(address indexed creator, address indexed token, address indexed factory);

    struct Action {
        uint8 actionType;
        address adapter;
        address tokenA;
        address tokenB;
        address to;
        uint256 amountA;
        uint256 amountB;
        uint256 deadline;
        bytes data;
    }

    constructor(address _weth, address _treasury, uint256 _minTip) Ownable(msg.sender) {
        weth = _weth;
        treasury = _treasury;
        minTip = _minTip;
        baseTip = 0.000005 ether;
        perActionTip = 0.0000005 ether;
        gasShareBps = 0;
        createTokenFee = 0.01 ether;
    }

    function addAdapter(address adapter, string calldata name) external onlyOwner {
        require(!isAdapter[adapter], "Already adapter");
        require(adapter != address(0), "Zero adapter");
        require(bytes(name).length > 0, "Name required");
        isAdapter[adapter] = true;
        adapterName[adapter] = name;
        adapters.push(adapter);
        emit AdapterAdded(adapter, name);
    }

    function removeAdapter(address adapter) external onlyOwner {
        require(adapter != address(0), "Zero adapter");
        require(isAdapter[adapter], "Not an adapter");
        isAdapter[adapter] = false;
        delete adapterName[adapter];
        for (uint256 i = 0; i < adapters.length; i++) {
            if (adapters[i] == adapter) {
                adapters[i] = adapters[adapters.length - 1];
                adapters.pop();
                break;
            }
        }
        emit AdapterRemoved(adapter);
    }

    function getAdapters() external view returns (address[] memory) {
        return adapters;
    }

    function getAdapterCount() external view returns (address[] memory) {
        return adapters;
    }

    function setWeth(address _weth) external onlyOwner {
        weth = _weth;
    }

    function setTreasury(address _treasury) external onlyOwner {
        treasury = _treasury;
    }

    function setMinTip(uint256 _newMinTip) external onlyOwner {
        require(_newMinTip > 0, "Min TIP must be above zero");
        uint256 oldMinTip = minTip;
        minTip = _newMinTip;
        emit MinTipUpdated(oldMinTip, _newMinTip);
    }

    function setBaseTip(uint256 _newBaseTip) external onlyOwner {
        uint256 oldBaseTip = baseTip;
        baseTip = _newBaseTip;
        emit BaseTipUpdated(oldBaseTip, _newBaseTip);
    }

    function setPerActionTip(uint256 _newPerActionTip) external onlyOwner {
        uint256 oldPerActionTip = perActionTip;
        perActionTip = _newPerActionTip;
        emit PerActionTipUpdated(oldPerActionTip, _newPerActionTip);
    }

    function setGasShareBps(uint256 _newGasShareBps) external onlyOwner {
        require(_newGasShareBps <= 10000, "Gas share too high");
        uint256 oldGasShareBps = gasShareBps;
        gasShareBps = _newGasShareBps;
        emit GasShareUpdated(oldGasShareBps, _newGasShareBps);
    }

    function setTokenFactory(address _factory) external onlyOwner {
        require(_factory != address(0), "Zero factory");
        address oldFactory = tokenFactory;
        tokenFactory = _factory;
        emit TokenFactoryUpdated(oldFactory, _factory);
    }

    function setCreateTokenFee(uint256 _newFee) external onlyOwner {
        uint256 oldFee = createTokenFee;
        createTokenFee = _newFee;
        emit CreateTokenFeeUpdated(oldFee, _newFee);
    }

    function getLastCreatedToken() external view returns (address) {
        return _lastCreatedToken;
    }

    function getLastCreatedPool() external view returns (address) {
        return _lastCreatedPool;
    }

    function _requiredTip(uint256 actionCount, uint256 estimatedGasFee) internal view returns (uint256) {
        if (actionCount > MAX_USER_ACTIONS) {
            revert MaxActionsExceeded(actionCount, MAX_USER_ACTIONS);
        }
        uint256 gasShare = (estimatedGasFee * gasShareBps) / BPS_DENOMINATOR;
        uint256 calculated = baseTip + gasShare + (perActionTip * actionCount);
        if (calculated < minTip) {
            return minTip;
        }
        return calculated;
    }

    function previewDynamicTip(uint256 actionCount, uint256 estimatedGasFee) public view returns (uint256) {
        return _requiredTip(actionCount, estimatedGasFee);
    }

    function previewBundleCost(uint256 actionCount, uint256 estimatedGasFee, uint256 createTokenCount) public view returns (uint256 tip, uint256 factoryFees, uint256 total) {
        tip = _requiredTip(actionCount, estimatedGasFee);
        factoryFees = createTokenFee * createTokenCount;
        total = tip + factoryFees;
    }

    function getTipConfig() external view returns (uint256, uint256, uint256, uint256) {
        return (minTip, baseTip, perActionTip, gasShareBps);
    }

    function _countUserActions(Action[] calldata actions) internal pure returns (uint256) {
        uint256 count = 0;
        for (uint256 i = 0; i < actions.length; i++) {
            if (actions[i].actionType != ACTION_PULL) {
                count++;
            }
        }
        return count;
    }

    function _countCreateToken(Action[] calldata actions) internal pure returns (uint256) {
        uint256 count = 0;
        for (uint256 i = 0; i < actions.length; i++) {
            if (actions[i].actionType == ACTION_CREATE_TOKEN) {
                count++;
            }
        }
        return count;
    }

    function _trackToken(address token) internal {
        if (token == address(0)) return;
        if (token == NEW_TOKEN) return;
        if (!_isTouched[token]) {
            _isTouched[token] = true;
            _touchedTokens.push(token);
        }
    }

    function _clearTouched() internal {
        for (uint256 i = 0; i < _touchedTokens.length; i++) {
            _isTouched[_touchedTokens[i]] = false;
        }
        delete _touchedTokens;
    }

    function _ethAvailable() internal view returns (uint256) {
        uint256 bal = address(this).balance;
        if (bal <= _feeReserved) {
            return 0;
        }
        return bal - _feeReserved;
    }

    function _resolveToken(address token) internal view returns (address) {
        if (token == NEW_TOKEN) {
            return _lastCreatedToken;
        }
        return token;
    }

    function _resolveAmount(address token, uint256 amount) internal view returns (uint256) {
        if (amount == ALL) {
            if (token == address(0)) {
                return _ethAvailable();
            }
            address resolved = _resolveToken(token);
            return IERC20(resolved).balanceOf(address(this));
        }
        return amount;
    }

    function _resolvePullAmount(address token, uint256 amount) internal view returns (uint256) {
        if (amount == ALL) {
            address resolved = _resolveToken(token);
            return IERC20(resolved).balanceOf(msg.sender);
        }
        return amount;
    }

    function _resolveTokenId(address adapter, uint256 tokenIdInput) internal view returns (uint256) {
        if (tokenIdInput == LAST_TOKEN) {
            if (_lastTokenId != 0) {
                return _lastTokenId;
            }
            return IAdapterWithLastToken(adapter).lastMintedTokenId();
        }
        return tokenIdInput;
    }

    function executeActions(Action[] calldata actions, bool atomic, address referrer, uint256 estimatedGasFee) external payable nonReentrant {
        uint256 userActionCount = _countUserActions(actions);
        uint256 requiredTip = _requiredTip(userActionCount, estimatedGasFee);
        uint256 createCount = _countCreateToken(actions);
        uint256 requiredTotal = requiredTip + (createTokenFee * createCount);
        if (msg.value < requiredTotal) {
            revert TipBelowMinimum(msg.value, requiredTotal);
        }
        _executeBundle(actions, atomic, referrer, requiredTip, createCount);
    }

    function executeActionsWithTip(Action[] calldata actions, bool atomic, address referrer, uint256 userTip, uint256 estimatedGasFee) external payable nonReentrant {
        uint256 userActionCount = _countUserActions(actions);
        uint256 requiredTip = _requiredTip(userActionCount, estimatedGasFee);
        if (userTip < requiredTip) {
            revert TipBelowMinimum(userTip, requiredTip);
        }
        uint256 createCount = _countCreateToken(actions);
        uint256 requiredTotal = userTip + (createTokenFee * createCount);
        if (msg.value < requiredTotal) {
            revert TipBelowMinimum(msg.value, requiredTotal);
        }
        _executeBundle(actions, atomic, referrer, userTip, createCount);
    }

    function _executeBundle(Action[] calldata actions, bool atomic, address referrer, uint256 tipToPay, uint256 createCount) internal {
        referrer;
        uint256 userActionCount = 0;
        bool hasAddLiquidity = false;
        bool hasRemoveLiquidity = false;
        for (uint256 i = 0; i < actions.length; i++) {
            if (actions[i].actionType != ACTION_PULL) {
                userActionCount++;
            }
            if (actions[i].actionType == ACTION_ADD_LIQUIDITY) {
                hasAddLiquidity = true;
            }
            if (actions[i].actionType == ACTION_REMOVE_LIQUIDITY) {
                hasRemoveLiquidity = true;
            }
        }
        if (userActionCount > MAX_USER_ACTIONS) {
            revert MaxActionsExceeded(userActionCount, MAX_USER_ACTIONS);
        }
        if (userActionCount == 0) {
            revert NoUserActions();
        }
        if (hasAddLiquidity && hasRemoveLiquidity) {
            revert LiquidityConflict();
        }

        _lastTokenId = 0;
        _lastAmountOut = 0;
        _lastCreatedToken = address(0);
        _lastCreatedPool = address(0);
        _tipReserved = tipToPay;
        _feeReserved = tipToPay + (createTokenFee * createCount);
        _clearTouched();

        for (uint256 i = 0; i < actions.length; i++) {
            _trackToken(actions[i].tokenA);
            _trackToken(actions[i].tokenB);
        }
        for (uint256 i = 0; i < _touchedTokens.length; i++) {
            _startBalance[_touchedTokens[i]] = IERC20(_touchedTokens[i]).balanceOf(address(this));
        }

        for (uint256 i = 0; i < actions.length; i++) {
            Action calldata a = actions[i];
            bool ok = _executeOne(a);
            if (!ok) {
                emit ActionFailed(i, a.actionType);
            }
            if (!ok && atomic) {
                revert ActionFailedInAtomicBundle(i);
            }
        }

        if (_lastCreatedToken != address(0)) {
            _trackToken(_lastCreatedToken);
        }

        for (uint256 i = 0; i < _touchedTokens.length; i++) {
            address token = _touchedTokens[i];
            uint256 bal = IERC20(token).balanceOf(address(this));
            uint256 start = _startBalance[token];
            _startBalance[token] = 0;
            if (bal > start) {
                IERC20(token).safeTransfer(msg.sender, bal - start);
            }
        }
        _clearTouched();

        if (_lastCreatedToken != address(0)) {
            try IOwnableToken(_lastCreatedToken).transferOwnership(msg.sender) {} catch {}
        }

        _tipReserved = 0;
        _feeReserved = 0;

        if (tipToPay > 0 && address(this).balance >= tipToPay) {
            (bool sent, ) = payable(treasury).call{value: tipToPay}("");
            if (!sent) {
                revert TipTransferFailed();
            }
        }

        if (address(this).balance > 0) {
            (bool refunded, ) = payable(msg.sender).call{value: address(this).balance}("");
            if (!refunded) {
                revert RefundFailed();
            }
        }

        emit BundleExecuted(msg.sender, actions.length, atomic);
        emit BundleExecutedWithTip(msg.sender, actions.length, atomic, tipToPay);
    }

    function _executeOne(Action calldata a) internal returns (bool) {
        if (a.actionType == ACTION_SEND) {
            return _doSend(a);
        } else if (a.actionType == ACTION_SWAP) {
            return _doSwap(a);
        } else if (a.actionType == ACTION_ADD_LIQUIDITY) {
            return _doAddLiquidity(a);
        } else if (a.actionType == ACTION_REMOVE_LIQUIDITY) {
            return _doRemoveLiquidity(a);
        } else if (a.actionType == ACTION_WRAP) {
            return _doWrap(a);
        } else if (a.actionType == ACTION_UNWRAP) {
            return _doUnwrap(a);
        } else if (a.actionType == ACTION_PULL) {
            return _doPull(a);
        } else if (a.actionType == ACTION_CREATE_POOL) {
            return _doCreatePool(a);
        } else if (a.actionType == ACTION_DEPOSIT_VAULT) {
            return _doDepositVault(a);
        } else if (a.actionType == ACTION_WITHDRAW_VAULT) {
            return _doWithdrawVault(a);
        } else if (a.actionType == ACTION_CREATE_TOKEN) {
            return _doCreateToken(a);
        } else if (a.actionType >= ACTION_SUPPLY && a.actionType <= ACTION_WITHDRAW_COLLATERAL) {
            return _doLending(a);
        } else if (a.actionType == ACTION_CLAIM_FEES) {
            return _doClaimFees(a);
        } else if (a.actionType == ACTION_CLAIM_REWARDS) {
            return _doClaimRewards(a);
        }
        return false;
    }

    function _doSend(Action calldata a) internal returns (bool) {
        address tokenA = _resolveToken(a.tokenA);
        uint256 amount = _resolveAmount(a.tokenA, a.amountA);
        if (tokenA == address(0)) {
            if (_ethAvailable() < amount) return false;
            (bool sent, ) = payable(a.to).call{value: amount}("");
            return sent;
        } else {
            if (IERC20(tokenA).balanceOf(address(this)) < amount) return false;
            IERC20(tokenA).safeTransfer(a.to, amount);
            return true;
        }
    }

    function _doPull(Action calldata a) internal returns (bool) {
        address tokenA = _resolveToken(a.tokenA);
        if (tokenA == address(0)) return false;
        uint256 amount = _resolvePullAmount(a.tokenA, a.amountA);
        if (amount == 0) return false;
        if (IERC20(tokenA).balanceOf(msg.sender) < amount) return false;
        if (IERC20(tokenA).allowance(msg.sender, address(this)) < amount) return false;
        IERC20(tokenA).safeTransferFrom(msg.sender, address(this), amount);
        return true;
    }

    function _doWrap(Action calldata a) internal returns (bool) {
        uint256 amount = _resolveAmount(address(0), a.amountA);
        if (_ethAvailable() < amount) return false;
        IWETH(weth).deposit{value: amount}();
        return true;
    }

    function _doUnwrap(Action calldata a) internal returns (bool) {
        uint256 amount = _resolveAmount(weth, a.amountA);
        if (IERC20(weth).balanceOf(address(this)) < amount) return false;
        IWETH(weth).withdraw(amount);
        return true;
    }

    function _doSwap(Action calldata a) internal returns (bool) {
        if (!isAdapter[a.adapter]) {
            revert AdapterNotRegistered(a.adapter);
        }
        address tokenA = _resolveToken(a.tokenA);
        address tokenB = _resolveToken(a.tokenB);
        uint256 amountIn = _resolveAmount(a.tokenA, a.amountA);
        if (tokenA == address(0)) {
            if (_ethAvailable() < amountIn) return false;
        } else {
            if (IERC20(tokenA).balanceOf(address(this)) < amountIn) return false;
        }
        if (tokenA == address(0)) {
            IWETH(weth).deposit{value: amountIn}();
            IERC20(weth).forceApprove(a.adapter, amountIn);
            try ISwapAdapter(a.adapter).swap(weth, tokenB, amountIn, 0, a.deadline, a.data) returns (uint256 out) {
                _lastAmountOut = out;
                return true;
            } catch {
                return false;
            }
        }
        IERC20(tokenA).forceApprove(a.adapter, amountIn);
        try ISwapAdapter(a.adapter).swap(tokenA, tokenB, amountIn, 0, a.deadline, a.data) returns (uint256 out) {
            _lastAmountOut = out;
            return true;
        } catch {
            return false;
        }
    }

    function _doAddLiquidity(Action calldata a) internal returns (bool) {
        if (!isAdapter[a.adapter]) {
            revert AdapterNotRegistered(a.adapter);
        }
        address tokenA = _resolveToken(a.tokenA);
        address tokenB = _resolveToken(a.tokenB);
        uint256 amountA = _resolveAmount(a.tokenA, a.amountA);
        uint256 amountB = _resolveAmount(a.tokenB, a.amountB);
        if (tokenA == address(0)) {
            if (_ethAvailable() < amountA) return false;
        } else {
            if (IERC20(tokenA).balanceOf(address(this)) < amountA) return false;
        }
        if (tokenB == address(0)) {
            if (_ethAvailable() < amountB) return false;
        } else {
            if (IERC20(tokenB).balanceOf(address(this)) < amountB) return false;
        }
        IERC20(tokenA).forceApprove(a.adapter, amountA);
        IERC20(tokenB).forceApprove(a.adapter, amountB);
        try ILiquidityAdapter(a.adapter).addLiquidity(tokenA, tokenB, amountA, amountB, 0, 0, a.deadline, a.data) returns (uint256, uint256, uint256) {
            uint256 tid = 0;
            try IAdapterWithLastToken(a.adapter).lastMintedTokenId() returns (uint256 mintedId) {
                tid = mintedId;
            } catch {}
            if (tid == 0) return false;
            _lastTokenId = tid;
            address pm = IAdapterWithPositionManager(a.adapter).positionManager();
            INonfungiblePositionManager(pm).transferFrom(address(this), msg.sender, tid);
            return true;
        } catch {
            return false;
        }
    }

    function _doRemoveLiquidity(Action calldata a) internal returns (bool) {
        if (!isAdapter[a.adapter]) {
            revert AdapterNotRegistered(a.adapter);
        }
        uint256 tokenId = _resolveTokenId(a.adapter, a.amountA);
        if (tokenId == 0) return false;
        address pm = IAdapterWithPositionManager(a.adapter).positionManager();
        address nftOwner;
        try INonfungiblePositionManager(pm).ownerOf(tokenId) returns (address o) {
            nftOwner = o;
        } catch {
            return false;
        }
        if (nftOwner != msg.sender) return false;
        try INonfungiblePositionManager(pm).transferFrom(msg.sender, address(this), tokenId) {} catch {
            return false;
        }
        try INonfungiblePositionManager(pm).approve(a.adapter, tokenId) {} catch {
            try INonfungiblePositionManager(pm).transferFrom(address(this), msg.sender, tokenId) {} catch {}
            return false;
        }
        uint256 minA = 0;
        uint256 minB = 0;
        if (a.data.length >= 64) {
            (minA, minB) = abi.decode(a.data, (uint256, uint256));
        }
        bytes memory removeData = abi.encode(tokenId);
        try ILiquidityAdapter(a.adapter).removeLiquidity(a.tokenA, a.tokenB, a.amountB, minA, minB, a.deadline, removeData) returns (uint256, uint256) {
            try INonfungiblePositionManager(pm).transferFrom(address(this), msg.sender, tokenId) {} catch {}
            return true;
        } catch {
            try INonfungiblePositionManager(pm).transferFrom(address(this), msg.sender, tokenId) {} catch {}
            return false;
        }
    }

    function _doClaimFees(Action calldata a) internal returns (bool) {
        if (!isAdapter[a.adapter]) {
            revert AdapterNotRegistered(a.adapter);
        }
        uint256 tokenId = _resolveTokenId(a.adapter, a.amountA);
        if (tokenId == 0) return false;
        address pm = IAdapterWithPositionManager(a.adapter).positionManager();
        address nftOwner;
        try INonfungiblePositionManager(pm).ownerOf(tokenId) returns (address o) {
            nftOwner = o;
        } catch {
            return false;
        }
        if (nftOwner != msg.sender) return false;
        try INonfungiblePositionManager(pm).transferFrom(msg.sender, address(this), tokenId) {} catch {
            return false;
        }
        try INonfungiblePositionManager(pm).approve(a.adapter, tokenId) {} catch {
            try INonfungiblePositionManager(pm).transferFrom(address(this), msg.sender, tokenId) {} catch {}
            return false;
        }
        bytes memory claimData = abi.encode(tokenId);
        try IClaimFeesAdapter(a.adapter).claimFees(a.tokenA, a.tokenB, a.deadline, claimData) returns (uint256, uint256) {
            try INonfungiblePositionManager(pm).transferFrom(address(this), msg.sender, tokenId) {} catch {}
            return true;
        } catch {
            try INonfungiblePositionManager(pm).transferFrom(address(this), msg.sender, tokenId) {} catch {}
            return false;
        }
    }

    function _doClaimRewards(Action calldata a) internal returns (bool) {
        if (!isAdapter[a.adapter]) {
            revert AdapterNotRegistered(a.adapter);
        }
        try IRewardsAdapter(a.adapter).claimRewards(msg.sender, a.data) returns (address token, uint256 amount) {
            if (token == address(0) || amount == 0) return false;
            uint256 bal = IERC20(token).balanceOf(address(this));
            uint256 sendAmount = amount < bal ? amount : bal;
            if (sendAmount == 0) return false;
            IERC20(token).safeTransfer(msg.sender, sendAmount);
            return true;
        } catch {
            return false;
        }
    }

        function _doLending(Action calldata a) internal returns (bool) {
        if (!isAdapter[a.adapter]) {
            revert AdapterNotRegistered(a.adapter);
        }
        address token = _resolveToken(a.tokenA);
        bool keepMax = a.amountA == ALL && (a.actionType == ACTION_REPAY || a.actionType == ACTION_WITHDRAW_LENDING || a.actionType == ACTION_WITHDRAW_COLLATERAL);
        uint256 amount = keepMax ? type(uint256).max : _resolveAmount(a.tokenA, a.amountA);
        if (amount == 0) return false;
        bool pulls = a.actionType == ACTION_SUPPLY || a.actionType == ACTION_SUPPLY_COLLATERAL || a.actionType == ACTION_REPAY;
        if (pulls) {
            if (token == address(0)) return false;
            IERC20(token).forceApprove(a.adapter, amount);
        }
        bool ok = true;
        if (a.actionType == ACTION_SUPPLY) {
            try ILendingAdapter(a.adapter).supply(a.data, amount, msg.sender) {} catch { ok = false; }
        } else if (a.actionType == ACTION_SUPPLY_COLLATERAL) {
            try ILendingAdapter(a.adapter).supplyCollateral(a.data, amount, msg.sender) {} catch { ok = false; }
        } else if (a.actionType == ACTION_BORROW) {
            try ILendingAdapter(a.adapter).borrow(a.data, amount, msg.sender) {} catch { ok = false; }
        } else if (a.actionType == ACTION_REPAY) {
            try ILendingAdapter(a.adapter).repay(a.data, amount, msg.sender) {} catch { ok = false; }
        } else if (a.actionType == ACTION_WITHDRAW_LENDING) {
            try ILendingAdapter(a.adapter).withdraw(a.data, amount, msg.sender) {} catch { ok = false; }
        } else {
            try ILendingAdapter(a.adapter).withdrawCollateral(a.data, amount, msg.sender) {} catch { ok = false; }
        }
        if (pulls && token != address(0)) {
            IERC20(token).forceApprove(a.adapter, 0);
        }
        return ok;
    }

    function _doCreatePool(Action calldata a) internal returns (bool) {
        if (!isAdapter[a.adapter]) {
            revert AdapterNotRegistered(a.adapter);
        }
        address tokenA = _resolveToken(a.tokenA);
        address tokenB = _resolveToken(a.tokenB);
        if (tokenA == address(0) || tokenB == address(0)) return false;
        (uint24 fee, uint160 sqrtPriceX96) = abi.decode(a.data, (uint24, uint160));
        if (a.amountA > 0 && a.amountB > 0) {
            (uint256 amount0, uint256 amount1) = tokenA < tokenB ? (a.amountA, a.amountB) : (a.amountB, a.amountA);
            sqrtPriceX96 = uint160(Math.sqrt(Math.mulDiv(amount1, uint256(1) << 192, amount0)));
        }
        try ICreatePoolAdapter(a.adapter).createPool(tokenA, tokenB, fee, sqrtPriceX96) returns (address pool) {
            if (pool != address(0)) {
                _lastCreatedPool = pool;
                return true;
            }
            return false;
        } catch {
            return false;
        }
    }

    function _doDepositVault(Action calldata a) internal returns (bool) {
        address vault = _resolveToken(a.tokenA);
        address asset = _resolveToken(a.tokenB);
        if (vault == address(0) || asset == address(0)) return false;
        uint256 amount = _resolveAmount(a.tokenB, a.amountA);
        if (amount == 0) return false;
        if (IERC20(asset).balanceOf(address(this)) < amount) return false;
        address receiver = a.to == address(0) ? msg.sender : a.to;
        IERC20(asset).forceApprove(vault, amount);
        try IVault(vault).deposit(amount, receiver) returns (uint256 shares) {
            return shares > 0;
        } catch {
            return false;
        }
    }

    function _doWithdrawVault(Action calldata a) internal returns (bool) {
        address vault = _resolveToken(a.tokenA);
        if (vault == address(0)) return false;
        uint256 shares = _resolveAmount(a.tokenA, a.amountA);
        if (shares == 0) return false;
        if (IERC20(vault).balanceOf(address(this)) < shares) return false;
        address receiver = a.to == address(0) ? msg.sender : a.to;
        IERC20(vault).forceApprove(vault, shares);
        try IVault(vault).redeem(shares, receiver, address(this)) returns (uint256 assetsOut) {
            return assetsOut > 0;
        } catch {
            return false;
        }
    }

    function _doCreateToken(Action calldata a) internal returns (bool) {
        if (tokenFactory == address(0)) {
            revert FactoryNotSet();
        }
        (string memory name, string memory symbol, uint256 initialSupply, uint8 decimals_, bool mintable, string memory logoURI) = abi.decode(a.data, (string, string, uint256, uint8, bool, string));
        if (bytes(name).length == 0 || bytes(symbol).length == 0 || initialSupply == 0) return false;
        if (_feeReserved < createTokenFee) return false;
        _feeReserved -= createTokenFee;
        try ITokenFactory(tokenFactory).createToken{value: createTokenFee}(name, symbol, initialSupply, decimals_, mintable, logoURI) returns (address token) {
            if (token == address(0)) return false;
            _lastCreatedToken = token;
            _trackToken(token);
            emit TokenCreated(msg.sender, token, tokenFactory);
            return true;
        } catch {
            _feeReserved += createTokenFee;
            return false;
        }
    }

    receive() external payable {}
}

