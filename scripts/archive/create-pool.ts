import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  console.log("Creating pool with wallet:", signer.address);

  const FACTORY = ethers.getAddress("0x1f98431c8ad98523631ae4a59f26722bd3e9e599");
  const POSITION_MANAGER = ethers.getAddress("0x6b2937bde17889edcf8fbd8de31c3c2a70bc4d65");
  const WETH = ethers.getAddress("0x4c5ad485c18216aaf0d0a13dc1b1f1f76460503a");
  const USDC = ethers.getAddress("0x75faf114eafb1bdbe2f0316df893fd58ce46aa4d");
  const FEE = 3000;

  const factory = new ethers.Contract(
    FACTORY,
    [
      "function getPool(address tokenA, address tokenB, uint24 fee) view returns (address pool)",
      "function createPool(address tokenA, address tokenB, uint24 fee) returns (address pool)",
    ],
    signer
  );

  const poolAddr = await factory.getPool(WETH, USDC, FEE);
  if (poolAddr !== ethers.ZeroAddress) {
    console.log("Pool already exists:", poolAddr);
    console.log("Skip creation, run first-bundle directly");
    return;
  }

  // Sort tokens: token0 must be lower address
  const token0 = WETH.toLowerCase() < USDC.toLowerCase() ? WETH : USDC;
  const token1 = WETH.toLowerCase() < USDC.toLowerCase() ? USDC : WETH;
  console.log("token0:", token0);
  console.log("token1:", token1);

  // Price: 1 WETH = 3000 USDC
  // token0 = WETH (18 decimals), token1 = USDC (6 decimals)
  // price token1/token0 = 3000 * 10^6 / 10^18 = 3e-9
  // sqrtPriceX96 = sqrt(price) * 2^96
  const price = 3000 * 1e6 / 1e18;
  const sqrtPrice = Math.sqrt(price);
  const Q96 = 2n ** 96n;
  const sqrtPriceX96 = BigInt(Math.floor(sqrtPrice * Number(Q96)));
  console.log("sqrtPriceX96:", sqrtPriceX96.toString());

  console.log("Creating pool...");
  const createTx = await factory.createPool(WETH, USDC, FEE);
  await createTx.wait();
  const newPoolAddr = await factory.getPool(WETH, USDC, FEE);
  console.log("Pool created:", newPoolAddr);

  const pool = new ethers.Contract(
    newPoolAddr,
    ["function initialize(uint160 sqrtPriceX96)"],
    signer
  );
  console.log("Initializing pool...");
  const initTx = await pool.initialize(sqrtPriceX96);
  await initTx.wait();
  console.log("Pool initialized");

  // Add initial liquidity via Position Manager
  // Wrap 0.01 ETH to WETH, use 10 USDC from faucet
  const weth = new ethers.Contract(
    WETH,
    [
      "function deposit() payable",
      "function balanceOf(address) view returns (uint256)",
      "function approve(address spender, uint256 amount) returns (bool)",
    ],
    signer
  );

  const usdc = new ethers.Contract(
    USDC,
    [
      "function balanceOf(address) view returns (uint256)",
      "function approve(address spender, uint256 amount) returns (bool)",
    ],
    signer
  );

  const wethBal = await weth.balanceOf(signer.address);
  console.log("WETH balance before:", wethBal.toString());
  if (wethBal < ethers.parseEther("0.01")) {
    console.log("Wrapping 0.01 ETH to WETH...");
    const wrapTx = await weth.deposit({ value: ethers.parseEther("0.01") });
    await wrapTx.wait();
  }

  const usdcBal = await usdc.balanceOf(signer.address);
  console.log("USDC balance:", usdcBal.toString());
  if (usdcBal < ethers.parseUnits("10", 6)) {
    throw new Error("Need at least 10 USDC from faucet.circle.com for initial liquidity");
  }

  // Tick math: tick = log1.0001(price)
  // price here is token1/token0 adjusted = 3e-9
  const tick = Math.floor(Math.log(price) / Math.log(1.0001));
  const tickSpacing = 60;
  const tickLower = Math.floor((tick - 6000) / tickSpacing) * tickSpacing;
  const tickUpper = Math.ceil((tick + 6000) / tickSpacing) * tickSpacing;
  console.log("Current tick approx:", tick, "range:", tickLower, "to", tickUpper);

  const amount0Desired = token0 === WETH ? ethers.parseEther("0.01") : ethers.parseUnits("10", 6);
  const amount1Desired = token1 === WETH ? ethers.parseEther("0.01") : ethers.parseUnits("10", 6);

  console.log("Approving tokens to Position Manager...");
  await (await weth.approve(POSITION_MANAGER, ethers.parseEther("0.01"))).wait();
  await (await usdc.approve(POSITION_MANAGER, ethers.parseUnits("10", 6))).wait();

  const positionManager = new ethers.Contract(
    POSITION_MANAGER,
    [
      "function mint((address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, address recipient, uint256 deadline)) returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)",
    ],
    signer
  );

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  console.log("Minting initial position...");
  const mintTx = await positionManager.mint({
    token0,
    token1,
    fee: FEE,
    tickLower,
    tickUpper,
    amount0Desired,
    amount1Desired,
    amount0Min: 0,
    amount1Min: 0,
    recipient: signer.address,
    deadline,
  });
  const receipt = await mintTx.wait();
  console.log("Pool + initial liquidity DONE, tx:", receipt?.hash);
  console.log("Now run first-bundle");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});