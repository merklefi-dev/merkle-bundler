import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Test Router V2 CORRECT ABI (no deadline), wallet:", signer.address);

  const DEX_WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const ROUTER_V2 = ethers.getAddress("0x101F443B4d1b059569D643917553c771E1b9663E");
  const PERMIT2 = ethers.getAddress("0x000000000022D473030F116dDEE9F6B43aC78BA3");
  const FEE = 3000;

  const mrkl = new ethers.Contract(
    MRKL,
    ["function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );

  // Approve ke Permit2 + Permit2 approve Router (udah dilakuin di test sebelumnya, tapi ulangin biar yakin)
  await (await mrkl.approve(PERMIT2, ethers.parseEther("1"))).wait();
  const permit2 = new ethers.Contract(
    PERMIT2,
    ["function approve(address token, address spender, uint160 amount, uint48 expiration)"],
    signer
  );
  try {
    const tx = await permit2.approve(MRKL, ROUTER_V2, ethers.parseEther("1"), Math.floor(Date.now() / 1000) + 1800);
    await tx.wait();
    console.log("Permit2 approve Router done");
  } catch (e: any) {
    console.log("Permit2 approve:", e.message?.slice(0, 200));
  }

  // ABI V2 TANPA deadline
  const routerV2 = new ethers.Contract(
    ROUTER_V2,
    ["function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) returns (uint256)"],
    signer
  );

  console.log("\n--- Router V2 exactInputSingle NO deadline, 1 MRKL -> WETH ---");
  try {
    const out = await routerV2.exactInputSingle.staticCall({
      tokenIn: MRKL,
      tokenOut: DEX_WETH,
      fee: FEE,
      recipient: signer.address,
      amountIn: ethers.parseEther("1"),
      amountOutMinimum: 0,
      sqrtPriceLimitX96: 0,
    });
    console.log("PASSED: out =", ethers.formatEther(out), "WETH");
    console.log("Ini dia! Adapter harus pake ABI V2 tanpa deadline");
  } catch (e: any) {
    console.log("FAILED:", e.message?.slice(0, 400));
  }

  console.log("\n--- Router V2 exactInput NO deadline, path ---");
  const routerV2b = new ethers.Contract(
    ROUTER_V2,
    ["function exactInput((bytes path, address recipient, uint256 amountIn, uint256 amountOutMinimum)) returns (uint256)"],
    signer
  );
  const path = ethers.solidityPacked(["address", "uint24", "address"], [MRKL, FEE, DEX_WETH]);
  try {
    const out = await routerV2b.exactInput.staticCall({
      path,
      recipient: signer.address,
      amountIn: ethers.parseEther("1"),
      amountOutMinimum: 0,
    });
    console.log("PASSED exactInput: out =", ethers.formatEther(out), "WETH");
  } catch (e: any) {
    console.log("FAILED exactInput:", e.message?.slice(0, 400));
  }

  console.log("\nTest Router V2 correct done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});