import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  const BUNDLER = "0x6Cc43bE818ac230131F9128eB0095A448d754884";
  const ADAPTER = "0x3958e50358beb67E88A305Cb83f8482d65608767";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = Bundler.attach(BUNDLER);
  const deadline = Math.floor(Date.now() / 1000) + 3600;

  // Test SWAP fee 3000 doang
  try {
    console.log("Testing: PULL + SWAP fee 3000");
    const feeData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]);
    const tx = await bundler.executeActionsWithTip([
      { actionType: 6, adapter: ethers.ZeroAddress, tokenA: MRKL, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("1"), amountB: 0, deadline: 0, data: "0x" },
      { actionType: 1, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("1"), amountB: 0, deadline, data: feeData },
    ], true, ethers.ZeroAddress, ethers.parseEther("0.000005"));
    const r = await tx.wait();
    console.log("  ✅ SWAP 3000 SUKSES, Status:", r?.status);
  } catch (e: any) {
    console.log("  ❌ SWAP 3000 GAGAL");
    console.log("  Error:", e.message?.slice(0, 300));
  }

  // Test SWAP fee 10000 doang
  try {
    console.log("Testing: PULL + SWAP fee 10000");
    const feeData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [10000]);
    const tx = await bundler.executeActionsWithTip([
      { actionType: 6, adapter: ethers.ZeroAddress, tokenA: MRKL, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("1"), amountB: 0, deadline: 0, data: "0x" },
      { actionType: 1, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("1"), amountB: 0, deadline, data: feeData },
    ], true, ethers.ZeroAddress, ethers.parseEther("0.000005"));
    const r = await tx.wait();
    console.log("  ✅ SWAP 10000 SUKSES, Status:", r?.status);
  } catch (e: any) {
    console.log("  ❌ SWAP 10000 GAGAL");
    console.log("  Error:", e.message?.slice(0, 300));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });