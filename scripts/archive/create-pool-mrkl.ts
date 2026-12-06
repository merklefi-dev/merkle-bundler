import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  console.log("Creating WETH / MRKL pool with wallet:", signer.address);

  const FACTORY = ethers.getAddress("0x248ab79bbb9bc29bb72f7cd42f17e054fc40188e");
  const POSITION_MANAGER = ethers.getAddress("0x6b2937bde17889edcf8fbd8de31c3c2a70bc4d65");
  const WETH = ethers.getAddress("0x4c5ad485c18216aaf0d0a13dc1b1f1f76460503a");
  const MRKL = ethers.getAddress("0x9228f6a004e6262c1c6a750257e389a35f578f86");
  const FEE = 3000;

  const factory = new ethers.Contract(
    FACTORY,
    [
      "function getPool(address tokenA, address tokenB, uint24 fee) view returns (address pool)",
      "function createPool(address tokenA, address tokenB, uint24 fee) returns (address pool)",
    ],
    signer
  );

  const existing = await factory.getPool(WETH, MRKL, FEE);
  if (existing !== ethers.ZeroAddress) {
    console.log("Pool already exists:", existing);
    console.log("Skip creation, run test-lp-mrkl directly");
    return;
  }

  const token0 = WETH.toLowerCase() < MRKL.toLowerCase() ? WETH : MRKL;
  const token1 = WETH.toLowerCase() < MRKL.toLowerCase() ? MRKL : WETH;
  console.log("token0:", token0);
  console.log("token1:", token1);

  const price = 1000;
  const sqrtPrice = Math.sqrt(price);
  const Q96 = 2n ** 96n;
  const sqrtPriceX96 = BigInt(Math.floor(sqrtPrice * Number(Q96)));
  console.log("sqrtPriceX96:", sqrtPriceX96.toString());

  console.log("Creating pool...");
  await (await factory.createPool(WETH, MRKL, FEE)).wait();
  const poolAddr = await factory.getPool(WETH, MRKL, FEE);
  console.log("Pool created:", poolAddr);

  const pool = new ethers.Contract(poolAddr, ["function initialize(uint160 sqrtPriceX96)"], signer);
  console.log("Initializing pool...");
  await (await pool.initialize(sqrtPriceX96)).wait();
  console.log("Pool initialized");

  const weth = new ethers.Contract(
    WETH,
    [
      "function deposit() payable",
      "function balanceOf(address) view returns (uint256)",
      "function approve(address spender, uint256 amount) returns (bool)",
    ],
    signer
  );

  const mrkl = new ethers.Contract(
    MRKL,
    [
      "function balanceOf(address) view returns (uint256)",
      "function approve(address spender, uint256 amount) returns (bool)",
    ],
    signer
  );

  const wethBal = await weth.balanceOf(signer.address);
  if (wethBal < ethers.parseEther("0.01")) {
    console.log("Wrapping 0.01 ETH to WETH...");
    await (await weth.deposit({ value: ethers.parseEther("0.01") })).wait();
  }

  console.log("WETH balance:", (await weth.balanceOf(signer.address)).toString());
  console.log("MRKL balance:", (await mrkl.balanceOf(signer.address)).toString());

  const tick = Math.floor(Math.log(price) / Math.log(1.0001));
  const tickSpacing = 60;
  const tickLower = Math.floor((tick - 6000) / tickSpacing) * tickSpacing;
  const tickUpper = Math.ceil((tick + 6000) / tickSpacing) * tickSpacing;
  console.log("Tick range:", tickLower, "to", tickUpper);

  const wethAmount = ethers.parseEther("0.01");
  const mrklAmount = ethers.parseEther("10");
  const amount0Desired = token0 === WETH ? wethAmount : mrklAmount;
  const amount1Desired = token1 === WETH ? wethAmount : mrklAmount;

  console.log("Approving tokens...");
  await (await weth.approve(POSITION_MANAGER, wethAmount)).wait();
  await (await mrkl.approve(POSITION_MANAGER, mrklAmount)).wait();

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
  console.log("Now run test-lp-mrkl");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});