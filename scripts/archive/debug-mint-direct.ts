import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Debug mint direct, wallet:", signer.address);

  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const NEW_POOL = ethers.getAddress("0x9f53E0AC9663807cF177b13feA5ceBa40c8f8621");
  const PM = ethers.getAddress("0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65");

  const pool = new ethers.Contract(
    NEW_POOL,
    ["function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)", "function liquidity() view returns (uint128)", "function tickSpacing() view returns (int24)", "function fee() view returns (uint24)"],
    signer
  );
  const slot0 = await pool.slot0();
  console.log("Pool tick:", slot0.tick.toString());
  console.log("Pool liquidity:", (await pool.liquidity()).toString());
  console.log("Pool tickSpacing:", (await pool.tickSpacing()).toString());
  console.log("Pool fee:", (await pool.fee()).toString());

  const mrkl = new ethers.Contract(
    MRKL,
    ["function approve(address spender, uint256 amount) returns (bool)", "function balanceOf(address) view returns (uint256)"],
    signer
  );
  const weth = new ethers.Contract(
    WETH,
    ["function approve(address spender, uint256 amount) returns (bool)", "function balanceOf(address) view returns (uint256)", "function deposit() payable"],
    signer
  );

  if ((await weth.balanceOf(signer.address)) < ethers.parseEther("0.01")) {
    await (await weth.deposit({ value: ethers.parseEther("0.01") })).wait();
  }

  const pm = new ethers.Contract(
    PM,
    ["function mint((address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, address recipient, uint256 deadline)) returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)"],
    signer
  );

  const deadline = Math.floor(Date.now() / 1000) + 1800;

  // Test 1: Rasio pas harga 1 WETH = 1000 MRKL -> 0.01 WETH + 10 MRKL
  console.log("\n--- Test 1: Direct mint 0.01 WETH + 10 MRKL, range 63060-75120 ---");
  await (await weth.approve(PM, ethers.parseEther("0.01"))).wait();
  await (await mrkl.approve(PM, ethers.parseEther("10"))).wait();
  try {
    const res = await pm.mint.staticCall({
      token0: WETH,
      token1: MRKL,
      fee: 10000,
      tickLower: 63060,
      tickUpper: 75120,
      amount0Desired: ethers.parseEther("0.01"),
      amount1Desired: ethers.parseEther("10"),
      amount0Min: 0,
      amount1Min: 0,
      recipient: signer.address,
      deadline,
    });
    console.log("PASSED: Direct mint works, liquidity:", res.liquidity.toString(), "tokenId:", res.tokenId.toString());
  } catch (e: any) {
    console.log("FAILED: Direct mint 0.01 + 10");
    console.log("Reason:", e.message?.slice(0, 500));
  }

  // Test 2: Rasio lama 0.01 + 100, kalo ini yang gagal, berarti rasio-nya masalahnya
  console.log("\n--- Test 2: Direct mint 0.01 WETH + 100 MRKL ---");
  await (await mrkl.approve(PM, ethers.parseEther("100"))).wait();
  try {
    const res = await pm.mint.staticCall({
      token0: WETH,
      token1: MRKL,
      fee: 10000,
      tickLower: 63060,
      tickUpper: 75120,
      amount0Desired: ethers.parseEther("0.01"),
      amount1Desired: ethers.parseEther("100"),
      amount0Min: 0,
      amount1Min: 0,
      recipient: signer.address,
      deadline,
    });
    console.log("PASSED: Direct mint 0.01 + 100 works, liquidity:", res.liquidity.toString());
  } catch (e: any) {
    console.log("FAILED: Direct mint 0.01 + 100");
    console.log("Reason:", e.message?.slice(0, 500));
  }

  // Test 3: Range sempit di sekitar tick sekarang 69081, misal 68760 - 69360
  console.log("\n--- Test 3: Direct mint 0.01 + 10, range sempit 68760-69360 ---");
  try {
    const res = await pm.mint.staticCall({
      token0: WETH,
      token1: MRKL,
      fee: 10000,
      tickLower: 68760,
      tickUpper: 69360,
      amount0Desired: ethers.parseEther("0.01"),
      amount1Desired: ethers.parseEther("10"),
      amount0Min: 0,
      amount1Min: 0,
      recipient: signer.address,
      deadline,
    });
    console.log("PASSED: Direct mint narrow range works, liquidity:", res.liquidity.toString());
  } catch (e: any) {
    console.log("FAILED: Direct mint narrow range");
    console.log("Reason:", e.message?.slice(0, 500));
  }

  console.log("\nDebug done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});