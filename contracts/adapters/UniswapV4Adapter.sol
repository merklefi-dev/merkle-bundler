pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./ISwapAdapter.sol";

interface IPoolManager {
    struct PoolKey {
        address currency0;
        address currency1;
        uint24 fee;
        int24 tickSpacing;
        address hooks;
    }
    struct SwapParams {
        bool zeroForOne;
        int256 amountSpecified;
        uint160 sqrtPriceLimitX96;
    }
    function unlock(bytes calldata data) external returns (bytes memory);
}

interface IUniswapV4Quoter {
    function quoteExactInputSingle(address tokenIn, address tokenOut, uint24 fee, int24 tickSpacing, address hooks, uint256 amountIn, uint160 sqrtPriceLimitX96) external returns (uint256 amountOut);
}

contract UniswapV4Adapter is ISwapAdapter {
    using SafeERC20 for IERC20;

    address public immutable poolManager;
    address public immutable quoter;
    uint24 public fee = 3000;
    int24 public tickSpacing = 60;
    address public hooks = address(0);
    bool public active = true;

    constructor(address _poolManager, address _quoter) {
        poolManager = _poolManager;
        quoter = _quoter;
    }

    function dexName() external pure returns (string memory) {
        return "Uniswap";
    }

    function dexVersion() external pure returns (string memory) {
        return "V4";
    }

    function isActive() external view returns (bool) {
        return active;
    }

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external returns (uint256 amountOut) {
        try IUniswapV4Quoter(quoter).quoteExactInputSingle(tokenIn, tokenOut, fee, tickSpacing, hooks, amountIn, 0) returns (uint256 q) {
            return q;
        } catch {
            return 0;
        }
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline, bytes calldata data) external returns (uint256 amountOut) {
        uint24 useFee = fee;
        if (data.length >= 32) {
            useFee = uint24(abi.decode(data, (uint256)));
        }
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenIn).forceApprove(poolManager, amountIn);
        bytes memory unlockData = abi.encode(tokenIn, tokenOut, useFee, amountIn, amountOutMin, msg.sender, deadline);
        try IPoolManager(poolManager).unlock(unlockData) returns (bytes memory result) {
            amountOut = abi.decode(result, (uint256));
        } catch {
            amountOut = 0;
        }
        require(amountOut >= amountOutMin, "Slippage too high");
        return amountOut;
    }
}
