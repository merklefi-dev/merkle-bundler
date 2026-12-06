pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./ISwapAdapter.sol";
import "./ILiquidityAdapter.sol";

interface ICurvePoolUnified {
    function get_dy(int128 i, int128 j, uint256 dx) external view returns (uint256);
    function exchange(int128 i, int128 j, uint256 dx, uint256 min_dy) external returns (uint256);
    function coins(uint256 i) external view returns (address);
    function add_liquidity(uint256[] calldata amounts, uint256 min_mint_amount) external returns (uint256);
    function remove_liquidity(uint256 burn_amount, uint256[] calldata min_amounts) external returns (uint256[] memory);
    function calc_token_amount(uint256[] calldata amounts, bool is_deposit) external view returns (uint256);
}

contract CurveAdapter is ISwapAdapter, ILiquidityAdapter {
    using SafeERC20 for IERC20;

    address public immutable pool;
    bool public active = true;

    constructor(address _pool) {
        pool = _pool;
    }

    function dexName() external pure override(ISwapAdapter, ILiquidityAdapter) returns (string memory) {
        return "Curve";
    }

    function dexVersion() external pure override(ISwapAdapter, ILiquidityAdapter) returns (string memory) {
        return "Stable";
    }

    function isActive() external view override(ISwapAdapter, ILiquidityAdapter) returns (bool) {
        return active;
    }

    function _findIndex(address token) internal view returns (int128) {
        for (uint256 i = 0; i < 8; i++) {
            try ICurvePoolUnified(pool).coins(i) returns (address c) {
                if (c == token) return int128(int256(i));
            } catch {
                break;
            }
        }
        return -1;
    }

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external view returns (uint256 amountOut) {
        int128 i = _findIndex(tokenIn);
        int128 j = _findIndex(tokenOut);
        if (i < 0 || j < 0) return 0;
        try ICurvePoolUnified(pool).get_dy(i, j, amountIn) returns (uint256 dy) {
            return dy;
        } catch {
            return 0;
        }
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256, bytes calldata) external returns (uint256 amountOut) {
        int128 i = _findIndex(tokenIn);
        int128 j = _findIndex(tokenOut);
        require(i >= 0 && j >= 0, "Token not in pool");
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenIn).forceApprove(pool, amountIn);
        amountOut = ICurvePoolUnified(pool).exchange(i, j, amountIn, amountOutMin);
        IERC20(tokenOut).safeTransfer(msg.sender, amountOut);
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
        bytes calldata
    ) external returns (uint256 amountA, uint256 amountB, uint256 liquidity) {
        int128 idxA = _findIndex(tokenA);
        int128 idxB = _findIndex(tokenB);
        require(idxA >= 0 && idxB >= 0, "Token not in pool");
        uint256 n = 2;
        try ICurvePoolUnified(pool).coins(2) returns (address c) {
            if (c != address(0)) n = 3;
        } catch {}
        uint256[] memory amounts = new uint256[](n);
        amounts[uint256(int256(idxA))] = amountADesired;
        amounts[uint256(int256(idxB))] = amountBDesired;
        IERC20(tokenA).safeTransferFrom(msg.sender, address(this), amountADesired);
        IERC20(tokenB).safeTransferFrom(msg.sender, address(this), amountBDesired);
        IERC20(tokenA).forceApprove(pool, amountADesired);
        IERC20(tokenB).forceApprove(pool, amountBDesired);
        liquidity = ICurvePoolUnified(pool).add_liquidity(amounts, 0);
        amountA = amountADesired;
        amountB = amountBDesired;
        return (amountA, amountB, liquidity);
    }

    function removeLiquidity(
        address tokenA,
        address tokenB,
        uint256 liquidity,
        uint256 amountAMin,
        uint256 amountBMin,
        uint256,
        bytes calldata
    ) external returns (uint256 amountA, uint256 amountB) {
        int128 idxA = _findIndex(tokenA);
        int128 idxB = _findIndex(tokenB);
        require(idxA >= 0 && idxB >= 0, "Token not in pool");
        uint256 n = 2;
        try ICurvePoolUnified(pool).coins(2) returns (address c) {
            if (c != address(0)) n = 3;
        } catch {}
        uint256[] memory minAmounts = new uint256[](n);
        minAmounts[uint256(int256(idxA))] = amountAMin;
        minAmounts[uint256(int256(idxB))] = amountBMin;
        uint256[] memory out = ICurvePoolUnified(pool).remove_liquidity(liquidity, minAmounts);
        amountA = out[uint256(int256(idxA))];
        amountB = out[uint256(int256(idxB))];
        IERC20(tokenA).safeTransfer(msg.sender, amountA);
        IERC20(tokenB).safeTransfer(msg.sender, amountB);
        return (amountA, amountB);
    }
}
