import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Cleanup adapters, wallet:", signer.address);

  const BUNDLER = ethers.getAddress("0xDd1e61c0b3044C6C1e8b258e28973F52b7Ba91dd");
  const KEEP = ethers.getAddress("0x3958e50358beb67E88A305Cb83f8482d65608767");

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function getAdapters() view returns (address[])",
      "function removeAdapter(address adapter) external",
    ],
    signer
  );

  const list = await bundler.getAdapters();
  console.log("Before:", list.length, "adapters");
  for (const a of list) console.log(" -", a);

  for (const a of list) {
    if (a.toLowerCase() === KEEP.toLowerCase()) {
      console.log("KEEP:", a);
      continue;
    }
    console.log("Removing:", a);
    const tx = await bundler.removeAdapter(a);
    console.log(" Tx:", tx.hash);
    await tx.wait();
  }

  const after = await bundler.getAdapters();
  console.log("After:", after.length, "adapters");
  for (const a of after) console.log(" -", a);
  console.log("Done, sisa yang bener doang:", KEEP);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});