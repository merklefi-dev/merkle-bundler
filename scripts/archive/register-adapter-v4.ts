import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Register new adapter, wallet:", signer.address);

  const bundlerSaved = JSON.parse(fs.readFileSync("deployed-bundler-v2.json", "utf8"));
  const BUNDLER = ethers.getAddress(bundlerSaved.bundlerV2 ?? bundlerSaved.bundler ?? bundlerSaved.address);
  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter);

  console.log("Bundler:", BUNDLER);
  console.log("New adapter:", ADAPTER);

  const bundler = new ethers.Contract(
    BUNDLER,
    ["function registerAdapter(address adapter) external", "function setAdapter(address adapter) external", "function addAdapter(address adapter) external"],
    signer
  );

  // Coba registerAdapter dulu, kalo gak ada, coba setAdapter
  try {
    console.log("Trying registerAdapter...");
    const tx = await bundler.registerAdapter(ADAPTER);
    console.log("Tx:", tx.hash);
    await tx.wait();
    console.log("Registered via registerAdapter");
  } catch (e: any) {
    console.log("registerAdapter failed:", e.message?.slice(0, 200));
    console.log("Trying setAdapter...");
    try {
      const tx2 = await bundler.setAdapter(ADAPTER);
      console.log("Tx:", tx2.hash);
      await tx2.wait();
      console.log("Registered via setAdapter");
    } catch (e2: any) {
      console.log("setAdapter also failed:", e2.message?.slice(0, 300));
      console.log("Paste error ini + isi file register-adapter-correct.ts lu yang lama");
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});