import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  const BUNDLER_V3 = "0x1Ef8C1cF892C31f4b636B9Fac88e7fDD2E1dFeeC";
  const bundler = await ethers.getContractAt("MerkleBundlerV3", BUNDLER_V3);

  const ZERO = "0x0000000000000000000000000000000000000000";
  const DEADLINE = Math.floor(Date.now() / 1000) + 3600;

  const actions: any[] = [];
  for (let i = 0; i < 7; i++) {
    actions.push({
      actionType: 0,
      adapter: ZERO,
      tokenA: ZERO,
      tokenB: ZERO,
      to: signer.address,
      amountA: ethers.parseEther("0.00001"),
      amountB: 0,
      deadline: DEADLINE,
      data: "0x",
    });
  }

  console.log("Testing Bundle 16 on V3, 7 actions, should revert MaxActionsExceeded...");

  try {
    const tx = await bundler.executeActions(actions, true, ZERO, {
      value: ethers.parseEther("0.0001"),
    });
    await tx.wait();
    console.log("FAILED: should have reverted, but Status 1");
  } catch (e: any) {
    console.log("PASSED: reverted as expected");
    console.log("Error:", e.message.slice(0, 300));
    if (e.message.includes("MaxActionsExceeded")) {
      console.log("Error name: MaxActionsExceeded - FIXED!");
    }
  }

  try {
    await bundler.previewDynamicTip(7, ethers.parseEther("0.000008"));
    console.log("previewDynamicTip(7): did NOT revert");
  } catch (e: any) {
    console.log("previewDynamicTip(7): reverted as expected:", e.message.slice(0, 200));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });