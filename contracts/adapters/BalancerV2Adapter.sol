pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./ISwapAdapter.sol";
import "./ILiquidityAdapter.sol";

interface IBalancerVaultUnified {
    struct SingleSwap {
        bytes32 poolId;
        uint8 kind;
        address assetIn;
        address assetOut;
        uint256 amount;
        bytes userData;
    }
    struct FundManagement {
        address sender;
        bool fromInternalBalance;
        address payable recipient;
        bool toInternalBalance;
    }
    struct JoinPoolRequest {
        address[] assets;
        uint256[] maxAmountsIn;
        bytes userData;
        bool fromInternalBalance;
    }
    struct ExitPoolRequest {
        address[] assets;
        uint256[] minAmountsOut;
        bytes userData;
        bool toInternalBalance;
    }
    function queryBatchSwap(uint8 kind, SingleSwap[] calldata swaps, address[] calldata assets, FundManagement calldata funds) external returns (int256[] memory assetDeltas);
    function batchSwap(uint8 kind, SingleSwap[] calldata swaps, address[] calldata assets, FundManagement calldata funds, int256[] calldata limits, uint256 deadline) external returns (int256[] memory assetDeltas);
    function joinPool(bytes32 poolId, address sender, address recipient, JoinPoolRequest calldata request) external;
    function exitPool(bytes32 poolId, address sender, address payable recipient, ExitPoolRequest calldata request) external;
}

contract BalancerV2Adapter is ISwapAdapter, ILiquidityAdapter {
    using SafeERC20 for IERC20;

    address public immutable vault;
    bytes32 public poolId;
    bool public active = true;

    constructor(address _vault, bytes32 _poolId) {
        vault = _vault;
        poolId = _poolId;
    }

    function setPoolId(bytes32 _poolId) external {
        poolId = _poolId;
    }

    function dexName() external pure override(ISwapAdapter, ILiquidityAdapter) returns (string memory) {
        return "Balancer";
    }

    function dexVersion() external pure override(ISwapAdapter, ILiquidityAdapter) returns (string memory) {
        return "V2";
    }

    function isActive() external view override(ISwapAdapter, ILiquidityAdapter) returns (bool) {
        return active;
    }

    function _makeSwaps(bytes32 _poolId, address tokenIn, address tokenOut, uint256 amountIn) internal pure returns (IBalancerVaultUnified.SingleSwap[] memory swaps, address[] memory assets) {
        swaps = new IBalancerVaultUnified.SingleSwap[](1);
        swaps[0] = IBalancerVaultUnified.SingleSwap({
            poolId: _poolId,
            kind: 0,
            assetIn: tokenIn,
            assetOut: tokenOut,
            amount: amountIn,
            userData: ""
        });
        assets = new address[](2);
        assets[0] = tokenIn;
        assets[1] = tokenOut;
    }

    function _makeFunds(address sender, address payable recipient) internal pure returns (IBalancerVaultUnified.FundManagement memory funds) {
        funds = IBalancerVaultUnified.FundManagement({
            sender: sender,
            fromInternalBalance: false,
            recipient: recipient,
            toInternalBalance: false
        });
    }

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external returns (uint256 amountOut) {
        (IBalancerVaultUnified.SingleSwap[] memory swaps, address[] memory assets) = _makeSwaps(poolId, tokenIn, tokenOut, amountIn);
        IBalancerVaultUnified.FundManagement memory funds = _makeFunds(address(this), payable(address(this)));
        try IBalancerVaultUnified(vault).queryBatchSwap(0, swaps, assets, funds) returns (int256[] memory deltas) {
            if (deltas.length >= 2 && deltas[1] < 0) {
                return uint256(-deltas[1]);
            }
            return 0;
        } catch {
            return 0;
        }
    }

    function _doSwap(bytes32 _poolId, address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline) internal returns (uint256 amountOut) {
        (IBalancerVaultUnified.SingleSwap[] memory swaps, address[] memory assets) = _makeSwaps(_poolId, tokenIn, tokenOut, amountIn);
        IBalancerVaultUnified.FundManagement memory funds = _makeFunds(address(this), payable(msg.sender));
        int256[] memory limits = new int256[](2);
        limits[0] = int256(amountIn);
        limits[1] = -int256(amountOutMin);
        int256[] memory deltas = IBalancerVaultUnified(vault).batchSwap(0, swaps, assets, funds, limits, deadline);
        amountOut = uint256(-deltas[1]);
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline, bytes calldata data) external returns (uint256 amountOut) {
        bytes32 usePoolId = poolId;
        if (data.length >= 32) {
            usePoolId = abi.decode(data, (bytes32));
        }
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenIn).forceApprove(vault, amountIn);
        amountOut = _doSwap(usePoolId, tokenIn, tokenOut, amountIn, amountOutMin, deadline);
        return amountOut;
    }

    function addLiquidity(
        address tokenA,
        address tokenB,
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256,
        uint256,
        uint256,
        bytes calldata data
    ) external returns (uint256 amountA, uint256 amountB, uint256 liquidity) {
        bytes32 usePoolId = poolId;
        if (data.length >= 32) {
            usePoolId = abi.decode(data, (bytes32));
        }
        IERC20(tokenA).safeTransferFrom(msg.sender, address(this), amountADesired);
        IERC20(tokenB).safeTransferFrom(msg.sender, address(this), amountBDesired);
        IERC20(tokenA).forceApprove(vault, amountADesired);
        IERC20(tokenB).forceApprove(vault, amountBDesired);
        address[] memory assets = new address[](2);
        assets[0] = tokenA;
        assets[1] = tokenB;
        uint256[] memory maxAmountsIn = new uint256[](2);
        maxAmountsIn[0] = amountADesired;
        maxAmountsIn[1] = amountBDesired;
        IBalancerVaultUnified.JoinPoolRequest memory req = IBalancerVaultUnified.JoinPoolRequest({
            assets: assets,
            maxAmountsIn: maxAmountsIn,
            userData: abi.encode(uint256(1), maxAmountsIn),
            fromInternalBalance: false
        });
        IBalancerVaultUnified(vault).joinPool(usePoolId, address(this), msg.sender, req);
        amountA = amountADesired;
        amountB = amountBDesired;
        liquidity = 0;
        uint256 dustA = IERC20(tokenA).balanceOf(address(this));
        if (dustA > 0) IERC20(tokenA).safeTransfer(msg.sender, dustA);
        uint256 dustB = IERC20(tokenB).balanceOf(address(this));
        if (dustB > 0) IERC20(tokenB).safeTransfer(msg.sender, dustB);
        return (amountA, amountB, liquidity);
    }

    function removeLiquidity(
        address tokenA,
        address tokenB,
        uint256 liquidity,
        uint256 amountAMin,
        uint256 amountBMin,
        uint256,
        bytes calldata data
    ) external returns (uint256 amountA, uint256 amountB) {
        bytes32 usePoolId = poolId;
        if (data.length >= 32) {
            usePoolId = abi.decode(data, (bytes32));
        }
        address[] memory assets = new address[](2);
        assets[0] = tokenA;
        assets[1] = tokenB;
        uint256[] memory minAmountsOut = new uint256[](2);
        minAmountsOut[0] = amountAMin;
        minAmountsOut[1] = amountBMin;
        IBalancerVaultUnified.ExitPoolRequest memory req = IBalancerVaultUnified.ExitPoolRequest({
            assets: assets,
            minAmountsOut: minAmountsOut,
            userData: abi.encode(uint256(0), liquidity),
            toInternalBalance: false
        });
        IBalancerVaultUnified(vault).exitPool(usePoolId, address(this), payable(msg.sender), req);
        amountA = amountAMin;
        amountB = amountBMin;
        return (amountA, amountB);
    }
}
