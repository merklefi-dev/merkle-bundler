import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Test new pool DEX WETH, wallet:", signer.address);

  const DEX_WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const NEW_POOL = ethers.getAddress("0xFf56dc9BB3D75946142f16f3a9658dA1E41c1619");
  const QUOTER = ethers.getAddress("0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B");
  const ROUTER = ethers.getAddress("0x101F443B4d1b059569D643917553c771E1b9663E");

  const pool = new ethers.Contract(
    NEW_POOL,
    ["function liquidity() view returns (uint128)", "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)"],
    signer
  );
  console.log("Pool:", NEW_POOL);
  console.log("Liquidity:", (await pool.liquidity()).toString());
  console.log("Tick:", (await pool.slot0()).tick.toString());

  const quoter = new ethers.Contract(
    QUOTER,
    ["function quoteExactInputSingle(address tokenIn, address tokenOut, uint24 fee, uint256 amountIn, uint160 sqrtPriceLimitX96) returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)"],
    signer
  );
  console.log("\n--- Quoter 1 MRKL -> DEX WETH fee 10000 ---");
  try {
    const q = await quoter.quoteExactInputSingle.staticCall(MRKL, DEX_WETH, 10000, ethers.parseEther("1"), 0);
    console.log("PASSED: out =", ethers.formatEther(q[0]), "WETH");
  } catch (e: any) {
    console.log("FAILED:", e.message?.slice(0, 300));
  }

  console.log("\n--- Direct Router 1 MRKL -> DEX WETH ---");
  const mrkl = new ethers.Contract(MRKL, ["function approve(address spender, uint256 amount) returns (bool)"], signer);
  const router = new ethers.Contract(
    ROUTER,
    ["function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) returns (uint256)"],
    signer
  );
  await (await mrkl.approve(ROUTER, ethers.parseEther("1"))).wait();
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  try {
    const out = await router.exactInputSingle.staticCall({
      tokenIn: MRKL,
      tokenOut: DEX_WETH,
      fee: 10000,
      recipient: signer.address,
      deadline,
      amountIn: ethers.parseEther("1"),
      amountOutMinimum: 0,
      sqrtPriceLimitX96: 0,
    });
    console.log("PASSED: Direct Router out =", ethers.formatEther(out), "WETH");
  } catch (e: any) {
    console.log("FAILED:", e.message?.slice(0, 300));
  }

  // Update Bundler weth() ke DEX WETH
  const bundlerSaved = JSON.parse(fs.readFileSync("deployed-bundler-v2.json", "utf8"));
  const BUNDLER = ethers.getAddress(bundlerSaved.bundlerV2);
  const bundler = new ethers.Contract(
    BUNDLER,
    ["function weth() view returns (address)", "function setWeth(address _weth)"],
    signer
  );
  console.log("\nBundler:", BUNDLER);
  console.log("Bundler weth before:", await bundler.weth());
  if ((await bundler.weth()).toLowerCase() !== DEX_WETH.toLowerCase()) {
    console.log("Updating Bundler weth to DEX WETH...");
    const tx = await bundler.setWeth(DEX_WETH);
    console.log("Tx:", tx.hash);
    await tx.wait();
    console.log("Bundler weth after:", await bundler.weth());
  } else {
    console.log("Bundler weth already DEX WETH");
  }

  console.log("\nTest new pool done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});