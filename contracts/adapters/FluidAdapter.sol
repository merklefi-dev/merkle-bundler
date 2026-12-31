// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

interface IFluidDex {
    struct Implementations {
        address implementation;
        address userModule;
        address adminModule;
        address secondaryImplementation;
        address viewsImplementation;
    }
    struct ConstantViews {
        uint256 dexId;
        address liquidity;
        address factory;
        Implementations implementations;
        address deployerContract;
        address token0;
        address token1;
        bytes32 supplyToken0Slot;
        bytes32 borrowToken0Slot;
        bytes32 supplyToken1Slot;
        bytes32 borrowToken1Slot;
        bytes32 exchangePriceToken0Slot;
        bytes32 exchangePriceToken1Slot;
        uint256 oracleMapping;
    }
    function constantsView() external view returns (ConstantViews memory);
    function swapIn(bool swap0to1, uint256 amountIn, uint256 amountOutMin, address to) external payable returns (uint256 amountOut);
}

contract FluidAdapter {
    using SafeERC20 for IERC20;

    address public immutable factory;
    address public owner;
    uint256 public lastSwapOut;

    address private constant DEAD = 0x000000000000000000000000000000000000dEaD;

    event SwapExecuted(address indexed tokenIn, address indexed tokenOut, uint256 amountIn, uint256 amountOut, address pool);

    error ZeroAmount();
    error PoolNotFound();
    error NotPool();
    error Slippage();
    error NotOwner();
    error QuoteFailed();
    error NotSupported();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address _factory) {
        factory = _factory;
        owner = msg.sender;
    }

    function dexName() external pure returns (string memory) {
        return "Fluid";
    }

    function dexVersion() external pure returns (string memory) {
        return "DEX";
    }

    function isActive() external pure returns (bool) {
        return true;
    }

    function _validatePool(address pool, address tokenIn, address tokenOut) internal view returns (bool swap0to1) {
        if (pool == address(0)) revert PoolNotFound();
        IFluidDex.ConstantViews memory c = IFluidDex(pool).constantsView();
        if (c.factory != factory) revert NotPool();
        if (tokenIn == c.token0 && tokenOut == c.token1) return true;
        if (tokenIn == c.token1 && tokenOut == c.token0) return false;
        revert PoolNotFound();
    }

    function getQuote(address, address, uint256) external pure returns (uint256) {
        revert QuoteFailed();
    }

    function getQuotePool(address pool, address tokenIn, address tokenOut, uint256 amountIn) external returns (uint256 amountOut) {
        bool swap0to1 = _validatePool(pool, tokenIn, tokenOut);
        (bool ok, bytes memory ret) = pool.call(
            abi.encodeWithSelector(IFluidDex.swapIn.selector, swap0to1, amountIn, 0, DEAD)
        );
        if (ok || ret.length < 36) revert QuoteFailed();
        amountOut = abi.decode(_slice(ret, 4), (uint256));
    }

    function _slice(bytes memory data, uint256 start) internal pure returns (bytes memory out) {
        out = new bytes(data.length - start);
        for (uint256 i = 0; i < out.length; i++) {
            out[i] = data[start + i];
        }
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256, bytes calldata data) external returns (uint256) {
        if (amountIn == 0) revert ZeroAmount();
        address pool = abi.decode(data, (address));
        bool swap0to1 = _validatePool(pool, tokenIn, tokenOut);

        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenIn).forceApprove(pool, amountIn);
        uint256 out = IFluidDex(pool).swapIn(swap0to1, amountIn, minOut, msg.sender);
        IERC20(tokenIn).forceApprove(pool, 0);

        if (out < minOut) revert Slippage();
        lastSwapOut = out;
        emit SwapExecuted(tokenIn, tokenOut, amountIn, out, pool);
        return out;
    }

    function rescueToken(address token, uint256 amount, address to) external onlyOwner {
        IERC20(token).safeTransfer(to, amount);
    }

    receive() external payable {}

    function addLiquidity(address, address, uint256, uint256, uint256, uint256, uint256, bytes calldata) external pure returns (uint256, uint256, uint256) {
        revert NotSupported();
    }

    function removeLiquidity(address, address, uint256, uint256, uint256, uint256, bytes calldata) external pure returns (uint256, uint256) {
        revert NotSupported();
    }

    function claimFees(address, address, uint256, bytes calldata) external pure returns (uint256, uint256) {
        revert NotSupported();
    }
}
