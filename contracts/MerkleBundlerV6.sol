// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./adapters/ISwapAdapter.sol";
import "./adapters/ILiquidityAdapter.sol";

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
}

interface ICreatePoolAdapter {
    function createPool(address tokenA, address tokenB, uint24 fee, uint160 sqrtPriceX96) external returns (address pool);
}

interface IVault {
    function asset() external view returns (address);
    function deposit(uint256 assets, address receiver) external returns (uint256 shares);
    function redeem(uint256 shares, address receiver, address owner) external returns (uint256 assets);
    function previewDeposit(uint256 assets) external view returns (uint256 shares);
    function previewRedeem(uint256 shares) external view returns (uint256 assets);
}

contract MerkleBundlerV6 is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    error MaxActionsExceeded(uint256 count, uint256 max);
    error NoUserActions();
    error TipBelowMinimum(uint256 provided, uint256 minimum);
    error AdapterNotRegistered(address adapter);
    error ActionFailedInAtomicBundle(uint256 index);
    error LiquidityConflict();
    error TipTransferFailed();
    error RefundFailed();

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

    uint256 public constant ALL = type(uint256).max;
    uint256 public constant LAST_TOKEN = 0;
    uint256 public constant MAX_USER_ACTIONS = 5;
    uint256 public constant BPS_DENOMINATOR = 10000;

    address public weth;
    address public treasury;
    uint256 public minTip;
    uint256 public baseTip;
    uint256 public perActionTip;
    uint256 public gasShareBps;

    address[] public adapters;
    mapping(address => bool) public isAdapter;
    mapping(address => string) public adapterName;

    uint256 private _lastTokenId;
    uint256 private _lastAmountOut;

    address[] private _touchedTokens;
    mapping(address => bool) private _isTouched;

    event BundleExecuted(address indexed user, uint256 actionsCount, bool atomic);
    event BundleExecutedWithTip(address indexed user, uint256 actionsCount, bool atomic, uint256 tipPaid);
    event MinTipUpdated(uint256 oldMinTip, uint256 newMinTip);
    event BaseTipUpdated(uint256 oldBaseTip, uint256 newBaseTip);
    event PerActionTipUpdated(uint256 oldPerActionTip, uint256 newPerActionTip);
    event GasShareUpdated(uint256 oldGasShareBps, uint256 newGasShareBps);
    event AdapterAdded(address indexed adapter, string name);
    event AdapterRemoved(address indexed adapter);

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
        baseTip = 0.000001 ether;
        perActionTip = 0.0000001 ether;
        gasShareBps = 1000;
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

    function getAdapterCount() external view returns (uint256) {
        return adapters.length;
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

    function previewDynamicTip(uint256 actionCount, uint256 estimatedGasFee) public view returns (uint256) {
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

    function _trackToken(address token) internal {
        if (token == address(0)) return;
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

    function _resolveAmount(address token, uint256 amount) internal view returns (uint256) {
        if (amount == ALL) {
            if (token == address(0)) {
                return address(this).balance;
            }
            return IERC20(token).balanceOf(address(this));
        }
        return amount;
    }

    function _resolvePullAmount(address token, uint256 amount) internal view returns (uint256) {
        if (amount == ALL) {
            return IERC20(token).balanceOf(msg.sender);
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

    function executeActions(Action[] calldata actions, bool atomic, address referrer) external payable nonReentrant {
        uint256 userActionCount = _countUserActions(actions);
        uint256 requiredTip = baseTip + (perActionTip * userActionCount);
        if (requiredTip < minTip) {
            requiredTip = minTip;
        }
        if (msg.value < requiredTip) {
            revert TipBelowMinimum(msg.value, requiredTip);
        }
        _executeBundle(actions, atomic, referrer, msg.value);
    }

    function executeActionsWithTip(Action[] calldata actions, bool atomic, address referrer, uint256 userTip) external payable nonReentrant {
        uint256 userActionCount = _countUserActions(actions);
        uint256 requiredTip = baseTip + (perActionTip * userActionCount);
        if (requiredTip < minTip) {
            requiredTip = minTip;
        }
        if (userTip < requiredTip) {
            revert TipBelowMinimum(userTip, requiredTip);
        }
        if (msg.value < userTip) {
            revert TipBelowMinimum(msg.value, userTip);
        }
        _executeBundle(actions, atomic, referrer, userTip);
    }

    function _executeBundle(Action[] calldata actions, bool atomic, address referrer, uint256 tipToPay) internal {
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
        _clearTouched();

        for (uint256 i = 0; i < actions.length; i++) {
            Action calldata a = actions[i];
            _trackToken(a.tokenA);
            _trackToken(a.tokenB);
            bool ok = _executeOne(a);
            if (!ok && atomic) {
                revert ActionFailedInAtomicBundle(i);
            }
        }

        for (uint256 i = 0; i < _touchedTokens.length; i++) {
            address token = _touchedTokens[i];
            uint256 bal = IERC20(token).balanceOf(address(this));
            if (bal > 0) {
                IERC20(token).safeTransfer(msg.sender, bal);
            }
        }
        _clearTouched();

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
        }
        return false;
    }

    function _doSend(Action calldata a) internal returns (bool) {
        uint256 amount = _resolveAmount(a.tokenA, a.amountA);
        if (a.tokenA == address(0)) {
            if (address(this).balance < amount) return false;
            (bool sent, ) = payable(a.to).call{value: amount}("");
            return sent;
        } else {
            if (IERC20(a.tokenA).balanceOf(address(this)) < amount) return false;
            IERC20(a.tokenA).safeTransfer(a.to, amount);
            return true;
        }
    }

    function _doPull(Action calldata a) internal returns (bool) {
        if (a.tokenA == address(0)) return false;
        uint256 amount = _resolvePullAmount(a.tokenA, a.amountA);
        if (amount == 0) return false;
        if (IERC20(a.tokenA).balanceOf(msg.sender) < amount) return false;
        if (IERC20(a.tokenA).allowance(msg.sender, address(this)) < amount) return false;
        IERC20(a.tokenA).safeTransferFrom(msg.sender, address(this), amount);
        return true;
    }

    function _doWrap(Action calldata a) internal returns (bool) {
        uint256 amount = _resolveAmount(address(0), a.amountA);
        if (address(this).balance < amount) return false;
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
        uint256 amountIn = _resolveAmount(a.tokenA, a.amountA);
        if (IERC20(a.tokenA).balanceOf(address(this)) < amountIn) return false;
        IERC20(a.tokenA).forceApprove(a.adapter, amountIn);
        try ISwapAdapter(a.adapter).swap(a.tokenA, a.tokenB, amountIn, 0, a.deadline, a.data) returns (uint256 out) {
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
        uint256 amountA = _resolveAmount(a.tokenA, a.amountA);
        uint256 amountB = _resolveAmount(a.tokenB, a.amountB);
        if (IERC20(a.tokenA).balanceOf(address(this)) < amountA) return false;
        if (IERC20(a.tokenB).balanceOf(address(this)) < amountB) return false;
        IERC20(a.tokenA).forceApprove(a.adapter, amountA);
        IERC20(a.tokenB).forceApprove(a.adapter, amountB);
        try ILiquidityAdapter(a.adapter).addLiquidity(a.tokenA, a.tokenB, amountA, amountB, 0, 0, a.deadline, a.data) returns (uint256, uint256, uint256) {
            try IAdapterWithLastToken(a.adapter).lastMintedTokenId() returns (uint256 tid) {
                if (tid != 0) {
                    _lastTokenId = tid;
                }
            } catch {}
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
        try INonfungiblePositionManager(pm).approve(a.adapter, tokenId) {} catch {
            return false;
        }
        bytes memory removeData = abi.encode(tokenId);
        try ILiquidityAdapter(a.adapter).removeLiquidity(a.tokenA, a.tokenB, a.amountB, 0, 0, a.deadline, removeData) returns (uint256, uint256) {
            return true;
        } catch {
            return false;
        }
    }

    function _doCreatePool(Action calldata a) internal returns (bool) {
        if (!isAdapter[a.adapter]) {
            revert AdapterNotRegistered(a.adapter);
        }
        if (a.tokenA == address(0) || a.tokenB == address(0)) return false;
        (uint24 fee, uint160 sqrtPriceX96) = abi.decode(a.data, (uint24, uint160));
        try ICreatePoolAdapter(a.adapter).createPool(a.tokenA, a.tokenB, fee, sqrtPriceX96) returns (address pool) {
            return pool != address(0);
        } catch {
            return false;
        }
    }

    function _doDepositVault(Action calldata a) internal returns (bool) {
        address vault = a.tokenA;
        address asset = a.tokenB;
        if (vault == address(0) || asset == address(0)) return false;
        uint256 amount = _resolveAmount(asset, a.amountA);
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
        address vault = a.tokenA;
        if (vault == address(0)) return false;
        uint256 shares = _resolveAmount(vault, a.amountA);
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

    receive() external payable {}
}