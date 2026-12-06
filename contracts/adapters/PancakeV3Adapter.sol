pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

interface IUniswapV3Factory {
    function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool);
}

interface IUniswapV3Pool {
    function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked);
    function liquidity() external view returns (uint128);
    function token0() external view returns (address);
    function token1() external view returns (address);
    function fee() external view returns (uint24);
    function tickSpacing() external view returns (int24);
}

interface INonfungiblePositionManager {
    struct MintParams {
        address token0;
        address token1;
        uint24 fee;
        int24 tickLower;
        int24 tickUpper;
        uint256 amount0Desired;
        uint256 amount1Desired;
        uint256 amount0Min;
        uint256 amount1Min;
        address recipient;
        uint256 deadline;
    }
    struct IncreaseLiquidityParams {
        uint256 tokenId;
        uint256 amount0Desired;
        uint256 amount1Desired;
        uint256 amount0Min;
        uint256 amount1Min;
        uint256 deadline;
    }
    struct DecreaseLiquidityParams {
        uint256 tokenId;
        uint128 liquidity;
        uint256 amount0Min;
        uint256 amount1Min;
        uint256 deadline;
    }
    struct CollectParams {
        uint256 tokenId;
        address recipient;
        uint128 amount0Max;
        uint128 amount1Max;
    }
    function mint(MintParams calldata params) external payable returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1);
    function increaseLiquidity(IncreaseLiquidityParams calldata params) external payable returns (uint128 liquidity, uint256 amount0, uint256 amount1);
    function decreaseLiquidity(DecreaseLiquidityParams calldata params) external payable returns (uint256 amount0, uint256 amount1);
    function collect(CollectParams calldata params) external payable returns (uint256 amount0, uint256 amount1);
    function positions(uint256 tokenId) external view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1);
    function ownerOf(uint256 tokenId) external view returns (address);
    function transferFrom(address from, address to, uint256 tokenId) external;
    function safeTransferFrom(address from, address to, uint256 tokenId) external;
    function approve(address to, uint256 tokenId) external;
}

interface ISwapRouter {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 deadline;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }
    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256 amountOut);
}

interface IWETH {
    function deposit() external payable;
    function withdraw(uint256 amount) external;
}

contract PancakeV3Adapter {
    using SafeERC20 for IERC20;

    address public immutable factory;
    address public immutable positionManager;
    address public immutable swapRouter;
    address public immutable weth;
    address public owner;
    uint256 public lastMintedTokenId;
    uint256 public lastSwapOut;

    event SwapExecuted(address indexed tokenIn, address indexed tokenOut, uint256 amountIn, uint256 amountOut, uint24 fee);
    event LiquidityAdded(address indexed tokenA, address indexed tokenB, uint256 tokenId, uint128 liquidity, uint24 fee);
    event LiquidityRemoved(address indexed tokenA, address indexed tokenB, uint256 tokenId, uint256 amount0, uint256 amount1);
    event LiquidityIncreased(uint256 indexed tokenId, uint128 liquidity, uint256 amount0, uint256 amount1);
    event FeesCollected(uint256 indexed tokenId, uint256 amount0, uint256 amount1);
    event Wrapped(address indexed user, uint256 amount);
    event Unwrapped(address indexed user, uint256 amount);

    error ZeroAmount();
    error InvalidFee();
    error InvalidTickRange();
    error NotOwner();
    error TransferFailed();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address _factory, address _positionManager, address _swapRouter, address _weth) {
        factory = _factory;
        positionManager = _positionManager;
        swapRouter = _swapRouter;
        weth = _weth;
        owner = msg.sender;
    }

    function setOwner(address _owner) external onlyOwner {
        owner = _owner;
    }

    function getPool(address tokenA, address tokenB, uint24 fee) public view returns (address) {
        return IUniswapV3Factory(factory).getPool(tokenA, tokenB, fee);
    }

    function getPoolInfo(address pool) public view returns (uint160 sqrtPriceX96, int24 tick, uint128 liquidity, address token0, address token1, uint24 fee, int24 tickSpacing) {
        IUniswapV3Pool p = IUniswapV3Pool(pool);
        (sqrtPriceX96, tick, , , , , ) = p.slot0();
        liquidity = p.liquidity();
        token0 = p.token0();
        token1 = p.token1();
        fee = p.fee();
        tickSpacing = p.tickSpacing();
    }

    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256 deadline, bytes calldata data) external returns (uint256) {
        if (amountIn == 0) revert ZeroAmount();
        uint24 fee = 3000;
        if (data.length >= 32) {
            fee = abi.decode(data, (uint24));
        }
        if (fee == 0) revert InvalidFee();
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenIn).forceApprove(swapRouter, amountIn);
        ISwapRouter.ExactInputSingleParams memory params = ISwapRouter.ExactInputSingleParams({
            tokenIn: tokenIn,
            tokenOut: tokenOut,
            fee: fee,
            recipient: msg.sender,
            deadline: deadline,
            amountIn: amountIn,
            amountOutMinimum: minOut,
            sqrtPriceLimitX96: 0
        });
        uint256 out = ISwapRouter(swapRouter).exactInputSingle(params);
        lastSwapOut = out;
        emit SwapExecuted(tokenIn, tokenOut, amountIn, out, fee);
        return out;
    }

    function addLiquidity(address tokenA, address tokenB, uint256 amountA, uint256 amountB, uint256 minA, uint256 minB, uint256 deadline, bytes calldata data) external returns (uint256, uint256, uint256) {
        (uint24 fee, int24 tickLower, int24 tickUpper) = abi.decode(data, (uint24, int24, int24));
        if (fee == 0) revert InvalidFee();
        if (tickLower >= tickUpper) revert InvalidTickRange();
        (address token0, address token1, uint256 amount0Desired, uint256 amount1Desired, uint256 min0, uint256 min1) = tokenA < tokenB
            ? (tokenA, tokenB, amountA, amountB, minA, minB)
            : (tokenB, tokenA, amountB, amountA, minB, minA);
        if (amount0Desired == 0 && amount1Desired == 0) revert ZeroAmount();
        IERC20(token0).safeTransferFrom(msg.sender, address(this), amount0Desired);
        IERC20(token1).safeTransferFrom(msg.sender, address(this), amount1Desired);
        IERC20(token0).forceApprove(positionManager, amount0Desired);
        IERC20(token1).forceApprove(positionManager, amount1Desired);
        INonfungiblePositionManager.MintParams memory params = INonfungiblePositionManager.MintParams({
            token0: token0,
            token1: token1,
            fee: fee,
            tickLower: tickLower,
            tickUpper: tickUpper,
            amount0Desired: amount0Desired,
            amount1Desired: amount1Desired,
            amount0Min: min0,
            amount1Min: min1,
            recipient: msg.sender,
            deadline: deadline
        });
        (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1) = INonfungiblePositionManager(positionManager).mint(params);
        lastMintedTokenId = tokenId;
        uint256 dust0 = IERC20(token0).balanceOf(address(this));
        if (dust0 > 0) IERC20(token0).safeTransfer(msg.sender, dust0);
        uint256 dust1 = IERC20(token1).balanceOf(address(this));
        if (dust1 > 0) IERC20(token1).safeTransfer(msg.sender, dust1);
        emit LiquidityAdded(tokenA, tokenB, tokenId, liquidity, fee);
        return (tokenId, amount0, amount1);
    }

    function removeLiquidity(address tokenA, address tokenB, uint256 tokenId, uint128 liquidity, uint256 minA, uint256 minB, uint256 deadline, bytes calldata data) external returns (uint256, uint256) {
        if (liquidity == 0) revert ZeroAmount();
        INonfungiblePositionManager.DecreaseLiquidityParams memory decParams = INonfungiblePositionManager.DecreaseLiquidityParams({
            tokenId: tokenId,
            liquidity: liquidity,
            amount0Min: minA,
            amount1Min: minB,
            deadline: deadline
        });
        INonfungiblePositionManager(positionManager).decreaseLiquidity(decParams);
        INonfungiblePositionManager.CollectParams memory colParams = INonfungiblePositionManager.CollectParams({
            tokenId: tokenId,
            recipient: msg.sender,
            amount0Max: type(uint128).max,
            amount1Max: type(uint128).max
        });
        (uint256 c0, uint256 c1) = INonfungiblePositionManager(positionManager).collect(colParams);
        emit LiquidityRemoved(tokenA, tokenB, tokenId, c0, c1);
        return (c0, c1);
    }

    function increaseLiquidity(uint256 tokenId, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, uint256 deadline) external returns (uint128, uint256, uint256) {
        (, , address token0, address token1, , , , , , , , ) = INonfungiblePositionManager(positionManager).positions(tokenId);
        IERC20(token0).safeTransferFrom(msg.sender, address(this), amount0Desired);
        IERC20(token1).safeTransferFrom(msg.sender, address(this), amount1Desired);
        IERC20(token0).forceApprove(positionManager, amount0Desired);
        IERC20(token1).forceApprove(positionManager, amount1Desired);
        INonfungiblePositionManager.IncreaseLiquidityParams memory params = INonfungiblePositionManager.IncreaseLiquidityParams({
            tokenId: tokenId,
            amount0Desired: amount0Desired,
            amount1Desired: amount1Desired,
            amount0Min: amount0Min,
            amount1Min: amount1Min,
            deadline: deadline
        });
        (uint128 liquidity, uint256 amount0, uint256 amount1) = INonfungiblePositionManager(positionManager).increaseLiquidity(params);
        uint256 dust0 = IERC20(token0).balanceOf(address(this));
        if (dust0 > 0) IERC20(token0).safeTransfer(msg.sender, dust0);
        uint256 dust1 = IERC20(token1).balanceOf(address(this));
        if (dust1 > 0) IERC20(token1).safeTransfer(msg.sender, dust1);
        emit LiquidityIncreased(tokenId, liquidity, amount0, amount1);
        return (liquidity, amount0, amount1);
    }

    function collectFees(uint256 tokenId, address recipient) external returns (uint256, uint256) {
        INonfungiblePositionManager.CollectParams memory params = INonfungiblePositionManager.CollectParams({
            tokenId: tokenId,
            recipient: recipient,
            amount0Max: type(uint128).max,
            amount1Max: type(uint128).max
        });
        (uint256 amount0, uint256 amount1) = INonfungiblePositionManager(positionManager).collect(params);
        emit FeesCollected(tokenId, amount0, amount1);
        return (amount0, amount1);
    }

    function getPosition(uint256 tokenId) external view returns (address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint128 tokensOwed0, uint128 tokensOwed1) {
        (, , token0, token1, fee, tickLower, tickUpper, liquidity, , , tokensOwed0, tokensOwed1) = INonfungiblePositionManager(positionManager).positions(tokenId);
    }

    function wrap(uint256 amount) external payable {
        if (msg.value > 0) {
            IWETH(weth).deposit{value: msg.value}();
            IERC20(weth).safeTransfer(msg.sender, msg.value);
            emit Wrapped(msg.sender, msg.value);
        } else if (amount > 0) {
            IWETH(weth).deposit{value: amount}();
            IERC20(weth).safeTransfer(msg.sender, amount);
            emit Wrapped(msg.sender, amount);
        }
    }

    function unwrap(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        IERC20(weth).safeTransferFrom(msg.sender, address(this), amount);
        IWETH(weth).withdraw(amount);
        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit Unwrapped(msg.sender, amount);
    }

    function rescueToken(address token, uint256 amount, address to) external onlyOwner {
        IERC20(token).safeTransfer(to, amount);
    }

    function rescueETH(uint256 amount, address to) external onlyOwner {
        (bool ok, ) = payable(to).call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    receive() external payable {}
}
