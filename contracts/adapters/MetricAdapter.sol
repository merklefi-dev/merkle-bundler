// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";


interface IMetricQuoter {
    function quoteLiveExactInSingle(address pool, address sender, bool zeroForOne, uint128 amountIn, uint128 priceLimitX64)
        external returns (uint256 amountInConsumed, uint256 amountOut);
}

interface IMetricRouter {
    struct ExactInputSingleParams {
        address pool;
        address tokenIn;
        address tokenOut;
        bool zeroForOne;
        uint128 amountIn;
        uint128 amountOutMinimum;
        address recipient;
        uint256 deadline;
        uint128 priceLimitX64;
        bytes extensionData;
    }
    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256 amountOut);
}

contract MetricAdapter {
    using SafeERC20 for IERC20;

    address public immutable router;
    address public immutable quoter;
    address public owner;
    uint256 public lastSwapOut;
    mapping(address => mapping(address => address)) public poolOf;
    mapping(address => address) public poolToken0;

    event SwapExecuted(address indexed tokenIn, address indexed tokenOut, uint256 amountIn, uint256 amountOut, address pool);
    event PoolRegistered(address indexed token0, address indexed token1, address pool);

    error ZeroAmount();
    error PoolNotFound();
    error Slippage();
    error NotOwner();
    error AmountTooLarge();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address _router, address _quoter) {
        router = _router;
        quoter = _quoter;
        owner = msg.sender;
    }

    function dexName() external pure returns (string memory) {
        return "Metric";
    }

    function dexVersion() external pure returns (string memory) {
        return "OMM";
    }

    function isActive() external pure returns (bool) {
        return true;
    }

    function registerPool(address pool, address token0, address token1) external onlyOwner {
        poolOf[token0][token1] = pool;
        poolOf[token1][token0] = pool;
        poolToken0[pool] = token0;
        emit PoolRegistered(token0, token1, pool);
    }

    function getQuote(address tokenIn, address tokenOut, uint256 amountIn) external returns (uint256 amountOut) {
        address pool = poolOf[tokenIn][tokenOut];
        if (pool == address(0)) return 0;
        if (amountIn > type(uint128).max) revert AmountTooLarge();
        bool zeroForOne = tokenIn == poolToken0[pool];
        (, amountOut) = IMetricQuoter(quoter).quoteLiveExactInSingle(pool, address(this), zeroForOne, uint128(amountIn), 0);
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256 deadline, bytes calldata data) external returns (uint256) {
        if (amountIn == 0) revert ZeroAmount();
        if (amountIn > type(uint128).max || minOut > type(uint128).max) revert AmountTooLarge();
        address pool = poolOf[tokenIn][tokenOut];
        if (data.length >= 32) {
            address dataPool = abi.decode(data, (address));
            if (dataPool != address(0)) pool = dataPool;
        }
        if (pool == address(0)) revert PoolNotFound();

        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenIn).forceApprove(router, amountIn);

        bool zeroForOne = tokenIn == poolToken0[pool];
        uint256 out = IMetricRouter(router).exactInputSingle(IMetricRouter.ExactInputSingleParams({
            pool: pool,
            tokenIn: tokenIn,
            tokenOut: tokenOut,
            zeroForOne: zeroForOne,
            amountIn: uint128(amountIn),
            amountOutMinimum: uint128(minOut),
            recipient: msg.sender,
            deadline: deadline == 0 ? block.timestamp + 3600 : deadline,
            priceLimitX64: 0,
            extensionData: ""
        }));
        if (out < minOut) revert Slippage();
        lastSwapOut = out;
        emit SwapExecuted(tokenIn, tokenOut, amountIn, out, pool);
        return out;
    }

    function rescueToken(address token, uint256 amount, address to) external onlyOwner {
        IERC20(token).safeTransfer(to, amount);
    }

    receive() external payable {}

    struct LiquidityDelta {
        int256[] binIdxs;
        uint256[] shares;
    }

    struct PoolImmutables {
        address factory;
        address token0;
        address token1;
        uint256 token0ScaleMultiplier;
        uint256 token1ScaleMultiplier;
        uint256 initialScaledToken0PerShareE18;
        uint256 initialScaledToken1PerShareE18;
        uint256 minimalOperationalLiquidity;
        address immutablePriceProvider;
        int256 lowestBin;
        int256 highestBin;
        address extension1;
        address extension2;
        address extension3;
        address extension4;
        address extension5;
        address extension6;
        address extension7;
        uint256 beforeAddLiquidityOrder;
        uint256 afterAddLiquidityOrder;
        uint256 beforeRemoveLiquidityOrder;
        uint256 afterRemoveLiquidityOrder;
        uint256 beforeSwapOrder;
        uint256 afterSwapOrder;
    }

    address public callbackPool;
    address public callbackToken0;
    address public callbackToken1;

    function metricOmmModifyLiquidityCallback(uint256 amount0Delta, uint256 amount1Delta, bytes calldata) external {
        require(msg.sender == callbackPool, "bad pool");
        if (amount0Delta > 0) IERC20(callbackToken0).safeTransfer(msg.sender, amount0Delta);
        if (amount1Delta > 0) IERC20(callbackToken1).safeTransfer(msg.sender, amount1Delta);
    }

    function _poolCall(address pool, bytes memory payload) internal returns (bytes memory) {
        (bool ok, bytes memory ret) = pool.call(payload);
        if (!ok) {
            assembly { revert(add(ret, 32), mload(ret)) }
        }
        return ret;
    }

    function addLiquidity(address tokenA, address tokenB, uint256 amountA, uint256 amountB, uint256, uint256, uint256, bytes calldata data) external returns (uint256, uint256, uint256) {
        if (amountA == 0 || amountB == 0) revert ZeroAmount();
        address pool = poolOf[tokenA][tokenB];
        if (pool == address(0)) revert PoolNotFound();
        bool aIs0 = tokenA == poolToken0[pool];
        address token0 = aIs0 ? tokenA : tokenB;
        address token1 = aIs0 ? tokenB : tokenA;
        uint256 amount0 = aIs0 ? amountA : amountB;
        uint256 amount1 = aIs0 ? amountB : amountA;

        LiquidityDelta memory deltas;
        if (data.length > 0) {
            deltas = abi.decode(data, (LiquidityDelta));
        } else {
            PoolImmutables memory im = abi.decode(_poolCall(pool, abi.encodeWithSignature("getImmutables()")), (PoolImmutables));
            uint256 shares0 = amount0 * im.token0ScaleMultiplier * 1e18 / im.initialScaledToken0PerShareE18;
            uint256 shares1 = amount1 * im.token1ScaleMultiplier * 1e18 / im.initialScaledToken1PerShareE18;
            uint256 totalShares = shares0 < shares1 ? shares0 : shares1;
            deltas.binIdxs = new int256[](5);
            deltas.shares = new uint256[](5);
            for (uint256 i = 0; i < 5; i++) {
                deltas.binIdxs[i] = int256(i) - 2;
                deltas.shares[i] = totalShares / 5;
            }
        }

        IERC20(tokenA).safeTransferFrom(msg.sender, address(this), amountA);
        IERC20(tokenB).safeTransferFrom(msg.sender, address(this), amountB);
        callbackPool = pool;
        callbackToken0 = token0;
        callbackToken1 = token1;
        bytes memory ret = _poolCall(pool, abi.encodeWithSignature(
            "addLiquidity(address,uint80,(int256[],uint256[]),bytes,bytes)",
            address(this), uint80(0), deltas, bytes(""), bytes("")
        ));
        callbackPool = address(0);
        (uint256 used0, uint256 used1) = abi.decode(ret, (uint256, uint256));
        uint256 dustA = IERC20(tokenA).balanceOf(address(this));
        if (dustA > 0) IERC20(tokenA).safeTransfer(msg.sender, dustA);
        uint256 dustB = IERC20(tokenB).balanceOf(address(this));
        if (dustB > 0) IERC20(tokenB).safeTransfer(msg.sender, dustB);
        uint256 totalShares;
        for (uint256 i = 0; i < deltas.shares.length; i++) totalShares += deltas.shares[i];
        return (aIs0 ? used0 : used1, aIs0 ? used1 : used0, totalShares);
    }

    function removeLiquidity(address tokenA, address tokenB, uint256, uint256, uint256, uint256, bytes calldata data) external returns (uint256, uint256) {
        address pool = poolOf[tokenA][tokenB];
        if (pool == address(0)) revert PoolNotFound();
        bool aIs0 = tokenA == poolToken0[pool];
        LiquidityDelta memory deltas = abi.decode(data, (LiquidityDelta));
        bytes memory ret = _poolCall(pool, abi.encodeWithSignature(
            "removeLiquidity(address,uint80,(int256[],uint256[]),bytes)",
            address(this), uint80(0), deltas, bytes("")
        ));
        (uint256 out0, uint256 out1) = abi.decode(ret, (uint256, uint256));
        if (out0 > 0) IERC20(aIs0 ? tokenA : tokenB).safeTransfer(msg.sender, out0);
        if (out1 > 0) IERC20(aIs0 ? tokenB : tokenA).safeTransfer(msg.sender, out1);
        return (aIs0 ? out0 : out1, aIs0 ? out1 : out0);
    }

    function claimFees(address, address, uint256, bytes calldata) external pure returns (uint256, uint256) {
        return (0, 0);
    }
}
