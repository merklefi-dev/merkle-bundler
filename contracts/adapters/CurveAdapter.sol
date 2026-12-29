// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

interface ICurveMetaRegistry {
    function get_coins(address pool) external view returns (address[8] memory);
}

interface ICurvePool {
    function get_dy(int128 i, int128 j, uint256 dx) external view returns (uint256);
    function exchange(int128 i, int128 j, uint256 dx, uint256 minDy, address receiver) external returns (uint256);
}

contract CurveAdapter {
    using SafeERC20 for IERC20;

    address public immutable factory;
    address public owner;
    uint256 public lastSwapOut;

    event SwapExecuted(address indexed tokenIn, address indexed tokenOut, uint256 amountIn, uint256 amountOut, address pool);

    error ZeroAmount();
    error PoolNotFound();
    error Slippage();
    error NotOwner();
    error QuoteFailed();
    error SwapFailed();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address _metaRegistry) {
        factory = _metaRegistry;
        owner = msg.sender;
    }

    function dexName() external pure returns (string memory) {
        return "Curve";
    }

    function dexVersion() external pure returns (string memory) {
        return "StableSwap";
    }

    function isActive() external pure returns (bool) {
        return true;
    }

    function _indices(address pool, address tokenIn, address tokenOut) internal view returns (int128 i, int128 j) {
        if (pool == address(0)) revert PoolNotFound();
        address[8] memory coins = ICurveMetaRegistry(factory).get_coins(pool);
        i = -1;
        j = -1;
        for (uint256 k = 0; k < 8; k++) {
            if (coins[k] == tokenIn) i = int128(int256(k));
            if (coins[k] == tokenOut) j = int128(int256(k));
        }
        if (i < 0 || j < 0) revert PoolNotFound();
    }

    function getQuote(address, address, uint256) external pure returns (uint256) {
        revert QuoteFailed();
    }

    function getQuotePool(address pool, address tokenIn, address tokenOut, uint256 amountIn) external view returns (uint256) {
        (int128 i, int128 j) = _indices(pool, tokenIn, tokenOut);
        return ICurvePool(pool).get_dy(i, j, amountIn);
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256, bytes calldata data) external returns (uint256) {
        if (amountIn == 0) revert ZeroAmount();
        address pool = abi.decode(data, (address));
        (int128 i, int128 j) = _indices(pool, tokenIn, tokenOut);

        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenIn).forceApprove(pool, amountIn);
        uint256 before = IERC20(tokenOut).balanceOf(address(this));
        (bool ok, ) = pool.call(
            abi.encodeWithSelector(ICurvePool.exchange.selector, i, j, amountIn, minOut, address(this))
        );
        IERC20(tokenIn).forceApprove(pool, 0);
        if (!ok) revert SwapFailed();
        uint256 out = IERC20(tokenOut).balanceOf(address(this)) - before;
        if (out < minOut) revert Slippage();
        IERC20(tokenOut).safeTransfer(msg.sender, out);

        lastSwapOut = out;
        emit SwapExecuted(tokenIn, tokenOut, amountIn, out, pool);
        return out;
    }

    function rescueToken(address token, uint256 amount, address to) external onlyOwner {
        IERC20(token).safeTransfer(to, amount);
    }

    receive() external payable {}
}
