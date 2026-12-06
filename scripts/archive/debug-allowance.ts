import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Debug allowance, wallet:", signer.address);

  const bundlerSaved = JSON.parse(fs.readFileSync("deployed-bundler-v2.json", "utf8"));
  const BUNDLER = ethers.getAddress(bundlerSaved.bundlerV2);
  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter);

  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const DEX_WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const PERMIT2 = ethers.getAddress("0x000000000022D473030F116dDEE9F6B43aC78BA3");
  const ROUTER = ethers.getAddress("0x101F443B4d1b059569D643917553c771E1b9663E");

  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function allowance(address owner, address spender) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );

  console.log("Bundler:", BUNDLER);
  console.log("Adapter:", ADAPTER);
  console.log("Bundler MRKL bal:", ethers.formatEther(await mrkl.balanceOf(BUNDLER)));
  console.log("Signer -> Bundler allowance:", ethers.formatEther(await mrkl.allowance(signer.address, BUNDLER)));
  console.log("Signer -> Adapter allowance:", ethers.formatEther(await mrkl.allowance(signer.address, ADAPTER)));
  console.log("Bundler -> Adapter allowance:", ethers.formatEther(await mrkl.allowance(BUNDLER, ADAPTER)));
  console.log("Adapter -> Permit2 allowance:", ethers.formatEther(await mrkl.allowance(ADAPTER, PERMIT2)));
  console.log("Adapter MRKL bal:", ethers.formatEther(await mrkl.balanceOf(ADAPTER)));

  // Coba adapter.swap beneran (bukan staticCall), pake amount kecil 0.1, biar dapet revert reason lengkap
  console.log("\n--- Try REAL adapter.swap 0.1 MRKL (bukan staticCall) ---");
  const adapter = new ethers.Contract(
    ADAPTER,
    ["function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256 deadline, bytes data) returns (uint256)"],
    signer
  );
  await (await mrkl.approve(ADAPTER, ethers.parseEther("1"))).wait();
  console.log("Signer -> Adapter allowance after approve:", ethers.formatEther(await mrkl.allowance(signer.address, ADAPTER)));
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [3000]);
  try {
    const tx = await adapter.swap(MRKL, DEX_WETH, ethers.parseEther("0.1"), 0, deadline, swapData);
    console.log("Tx:", tx.hash);
    const rc = await tx.wait();
    console.log("Status:", rc.status);
    console.log("PASSED real adapter.swap!");
  } catch (e: any) {
    console.log("FAILED real adapter.swap:", e.message?.slice(0, 600));
    // Coba decode revert reason-nya
    if (e.data) console.log("Revert data:", e.data);
  }

  console.log("\nDebug allowance done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});