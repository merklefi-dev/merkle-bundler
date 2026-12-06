import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Testing Swap directly via Adapter, wallet:", signer.address);

  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");

  // Read newest adapter from deploy output, do not hardcode old adapter
  const saved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(saved.adapter);
  console.log("Using Adapter:", ADAPTER);

  const weth = new ethers.Contract(
    WETH,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)"],
    signer
  );
  const adapter = new ethers.Contract(
    ADAPTER,
    [
      "function fee() view returns (uint24)",
      "function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline, bytes calldata data) returns (uint256)",
      "function getQuote(address tokenIn, address tokenOut, uint256 amountIn) returns (uint256)",
    ],
    signer
  );

  console.log("WETH before:", (await weth.balanceOf(signer.address)).toString());
  console.log("MRKL before:", (await mrkl.balanceOf(signer.address)).toString());
  console.log("Adapter fee state:", await adapter.fee());

  const amountIn = ethers.parseEther("0.002");
  const deadline = Math.floor(Date.now() / 1000) + 1800;

  // Approve Adapter to pull WETH
  await (await weth.approve(ADAPTER, amountIn)).wait();
  console.log("Approved Adapter");

  // Try 1: data = encode(uint256, 3000)
  console.log("\nTry 1: data = encode(uint256, 3000)...");
  try {
    const data1 = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [3000]);
    const tx = await adapter.swap(WETH, MRKL, amountIn, 0, deadline, data1);
    console.log("Tx sent:", tx.hash);
    const receipt = await tx.wait();
    console.log("Try 1 SUCCESS, status:", receipt.status);
    console.log("WETH after:", (await weth.balanceOf(signer.address)).toString());
    console.log("MRKL after:", (await mrkl.balanceOf(signer.address)).toString());
    return;
  } catch (e: any) {
    console.log("Try 1 FAILED:", (e?.reason || e?.message || "").slice(0, 300));
  }

  // Try 2: data = 0x (use default fee)
  console.log("\nTry 2: data = 0x (use default fee)...");
  await (await weth.approve(ADAPTER, amountIn)).wait();
  try {
    const tx = await adapter.swap(WETH, MRKL, amountIn, 0, deadline, "0x");
    console.log("Tx sent:", tx.hash);
    const receipt = await tx.wait();
    console.log("Try 2 SUCCESS, status:", receipt.status);
    console.log("WETH after:", (await weth.balanceOf(signer.address)).toString());
    console.log("MRKL after:", (await mrkl.balanceOf(signer.address)).toString());
    return;
  } catch (e: any) {
    console.log("Try 2 FAILED:", (e?.reason || e?.message || "").slice(0, 300));
  }

  console.log("If both fail, Router is rejecting - likely SwapRouter02 vs SwapRouter V1 interface mismatch");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});