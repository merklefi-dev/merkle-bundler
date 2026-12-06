import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Test transferFrom mentah, wallet:", signer.address);

  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter);
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const PERMIT2 = ethers.getAddress("0x000000000022D473030F116dDEE9F6B43aC78BA3");

  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function allowance(address owner, address spender) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)", "function transfer(address to, uint256 amount) returns (bool)", "function transferFrom(address from, address to, uint256 amount) returns (bool)"],
    signer
  );

  console.log("Adapter:", ADAPTER);
  console.log("Adapter MRKL bal before:", ethers.formatEther(await mrkl.balanceOf(ADAPTER)));

  // Test 1: transferFrom signer -> adapter, dipanggil signer langsung (bukan lewat adapter.swap)
  // Ini ngetes apakah token MRKL-nya ngebolehin transferFrom ke contract
  console.log("\n--- Test 1: token.transferFrom(signer -> adapter, 0.1) ---");
  await (await mrkl.approve(ADAPTER, ethers.parseEther("1"))).wait();
  console.log("Allowance signer->adapter:", ethers.formatEther(await mrkl.allowance(signer.address, ADAPTER)));
  try {
    const tx = await mrkl.transferFrom(signer.address, ADAPTER, ethers.parseEther("0.1"));
    await tx.wait();
    console.log("PASSED: transferFrom signer->adapter works");
    console.log("Adapter MRKL bal after:", ethers.formatEther(await mrkl.balanceOf(ADAPTER)));
  } catch (e: any) {
    console.log("FAILED transferFrom:", e.message?.slice(0, 400));
  }

  // Test 2: adapter approve ke Permit2, cek allowance-nya ke-set apa enggak
  // Kita cek via adapter yang sekarang punya 0.1 MRKL (kalo Test 1 lolos)
  console.log("\n--- Test 2: cek allowance adapter -> Permit2 ---");
  console.log("Adapter -> Permit2 allowance:", ethers.formatEther(await mrkl.allowance(ADAPTER, PERMIT2)));
  console.log("Kalo Test 1 PASSED tapi adapter.swap tetep STF, berarti STF-nya dari Permit2/Router narik dari adapter, bukan dari transfer pertama");

  console.log("\nDone");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});