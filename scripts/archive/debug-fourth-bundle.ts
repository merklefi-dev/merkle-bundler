import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Debug SWAP fee 10000 NEW FILE, wallet:", signer.address);

  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter);
  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const NEW_POOL = ethers.getAddress("0x9f53E0AC9663807cF177b13feA5ceBa40c8f8621");

  console.log("Adapter:", ADAPTER);
  console.log("Fresh pool:", NEW_POOL);

  const pool = new ethers.Contract(
    NEW_POOL,
    ["function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)", "function liquidity() view returns (uint128)"],
    signer
  );
  console.log("Pool tick:", (await pool.slot0()).tick.toString());
  console.log("Pool liquidity:", (await pool.liquidity()).toString());

  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const adapter = new ethers.Contract(
    ADAPTER,
    ["function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256 deadline, bytes data) returns (uint256)"],
    signer
  );

  const deadline = Math.floor(Date.now() / 1000) + 1800;

  for (const amt of ["1", "5", "30"]) {
    console.log(`\n--- Try Adapter SWAP ${amt} MRKL -> WETH, fee 10000 ---`);
    await (await mrkl.approve(ADAPTER, ethers.parseEther(amt))).wait();
    const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [10000]);
    try {
      const out = await adapter.swap.staticCall(MRKL, WETH, ethers.parseEther(amt), 0, deadline, swapData);
      console.log(`PASSED: ${amt} MRKL -> ${ethers.formatEther(out)} WETH`);
    } catch (e: any) {
      console.log(`FAILED: ${amt} MRKL, fee 10000`);
      console.log("Reason:", e.message?.slice(0, 400));
    }
  }

  console.log("\n--- Try Direct SwapRouter, bypass adapter, 1 MRKL fee 10000 ---");
  const ROUTER = ethers.getAddress("0x101F443B4d1b059569D643917553c771E1b9663E");
  const router = new ethers.Contract(
    ROUTER,
    ["function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) returns (uint256)"],
    signer
  );
  await (await mrkl.approve(ROUTER, ethers.parseEther("1"))).wait();
  try {
    const out = await router.exactInputSingle.staticCall({
      tokenIn: MRKL,
      tokenOut: WETH,
      fee: 10000,
      recipient: signer.address,
      deadline,
      amountIn: ethers.parseEther("1"),
      amountOutMinimum: 0,
      sqrtPriceLimitX96: 0,
    });
    console.log("PASSED: Direct Router swap works, out:", ethers.formatEther(out), "WETH, so adapter is the problem");
  } catch (e: any) {
    console.log("FAILED: Direct Router swap");
    console.log("Reason:", e.message?.slice(0, 500));
  }
  console.log("\nDebug done NEW FILE");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});