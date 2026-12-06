pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./ISwapAdapter.sol";
import "./ILiquidityAdapter.sol";

interface IAeroQuoterUnified {
    function quoteExactInputSingle(address tokenIn, address tokenOut, int24 tickSpacing, uint256 amountIn, uint160 sqrtPriceLimitX96) external returns (uint256 amountOut);
}

interface IAeroRouterUnified {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        int24 tickSpacing;
        address recipient;
        uint256 deadline;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }
    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256 amountOut);
}

interface IAeroPositionManager {
    struct MintParams {
        address token0;
        address token1;
        int24 tickSpacing;
        int24 tickLower;
        int24 tickUpper;
        uint256 amount0Desired;
        uint256 amount1Desired;
        uint256 amount0Min;
        uint256 amount1Min;
        address recipient;
        uint256 deadline;
    }
    function mint(MintParams calldata params) external payable returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1);
}

contract AeroSlipstreamAdapter is ISwapAdapter, ILiquidityAdapter {
    using SafeERC20 for IERC20;

    address public immutable router;
    address public immutable quoter;
    address public immutable positionManager;
    int24 public tickSpacing = 200;
    bool public active = true;

    int24 private constant MIN_TICK = -887272;
    int24 private constant MAX_TICK = 887272;

    constructor(address _router, address _quoter, address _positionManager) {
        router = _router;
        quoter = _quoter;
        positionManager = _positionManager;
    }

    function setTickSpacing(int24 _tickSpacing) external {
        tickSpacing = _tickSpacing;
    }

    function dexName() external pure override(ISwapAdapter, ILiquidityAdapter) returns (string memory) {
        return "Aerodrome";
    }

    function dexVersion() external pure override(ISwapAdapter, ILiquidityAdapter) returns (string memory) {
        return "Slipstream";
    }

    function isActive() external view override(ISwapAdapter, ILiquidityAdapter) returns (bool) {
        return active;
    }

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external returns (uint256 amountOut) {
        try IAeroQuoterUnified(quoter).quoteExactInputSingle(tokenIn, tokenOut, tickSpacing, amountIn, 0) returns (uint256 q) {
            return q;
        } catch {
            return 0;
        }
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline, bytes calldata data) external returns (uint256 amountOut) {
        int24 useTickSpacing = tickSpacing;
        if (data.length >= 32) {
            useTickSpacing = int24(abi.decode(data, (int256)));
        }
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenIn).forceApprove(router, amountIn);
        IAeroRouterUnified.ExactInputSingleParams memory params = IAeroRouterUnified.ExactInputSingleParams({
            tokenIn: tokenIn,
            tokenOut: tokenOut,
            tickSpacing: useTickSpacing,
            recipient: msg.sender,
            deadline: deadline,
            amountIn: amountIn,
            amountOutMinimum: amountOutMin,
            sqrtPriceLimitX96: 0
        });
        amountOut = IAeroRouterUnified(router).exactInputSingle(params);
        return amountOut;
    }

    function addLiquidity(
        address tokenA,
        address tokenB,
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256 amountAMin,
        uint256 amountBMin,
        uint256 deadline,
        bytes calldata data
    ) external returns (uint256 amountA, uint256 amountB, uint256 liquidity) {
        address token0 = tokenA < tokenB ? tokenA : tokenB;
        address token1 = tokenA < tokenB ? tokenB : tokenA;
        uint256 amount0Desired = tokenA < tokenB ? amountADesired : amountBDesired;
        uint256 amount1Desired = tokenA < tokenB ? amountBDesired : amountADesired;
        uint256 amount0Min = tokenA < tokenB ? amountAMin : amountBMin;
        uint256 amount1Min = tokenA < tokenB ? amountBMin : amountAMin;
        int24 useTickSpacing = tickSpacing;
        int24 tickLower = MIN_TICK;
        int24 tickUpper = MAX_TICK;
        if (data.length >= 96) {
            (useTickSpacing, tickLower, tickUpper) = abi.decode(data, (int24, int24, int24));
        }
        IERC20(token0).safeTransferFrom(msg.sender, address(this), amount0Desired);
        IERC20(token1).safeTransferFrom(msg.sender, address(this), amount1Desired);
        IERC20(token0).forceApprove(positionManager, amount0Desired);
        IERC20(token1).forceApprove(positionManager, amount1Desired);
        IAeroPositionManager.MintParams memory params = IAeroPositionManager.MintParams({
            token0: token0,
            token1: token1,
            tickSpacing: useTickSpacing,
            tickLower: tickLower,
            tickUpper: tickUpper,
            amount0Desired: amount0Desired,
            amount1Desired: amount1Desired,
            amount0Min: amount0Min,
            amount1Min: amount1Min,
            recipient: msg.sender,
            deadline: deadline
        });
        (uint256 tokenId, uint128 liq, uint256 a0, uint256 a1) = IAeroPositionManager(positionManager).mint(params);
        uint256 dust0 = IERC20(token0).balanceOf(address(this));
        if (dust0 > 0) IERC20(token0).safeTransfer(msg.sender, dust0);
        uint256 dust1 = IERC20(token1).balanceOf(address(this));
        if (dust1 > 0) IERC20(token1).safeTransfer(msg.sender, dust1);
        if (tokenA < tokenB) {
            amountA = a0;
            amountB = a1;
        } else {
            amountA = a1;
            amountB = a0;
        }
        liquidity = uint256(liq);
        tokenId;
        return (amountA, amountB, liquidity);
    }

    function removeLiquidity(
        address,
        address,
        uint256,
        uint256,
        uint256,
        uint256,
        bytes calldata
    ) external pure returns (uint256, uint256) {
        revert("Aero remove LP not wired yet");
    }
}
