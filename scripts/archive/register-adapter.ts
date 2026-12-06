import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Register adapter, wallet:", signer.address);

  const bundlerSaved = JSON.parse(fs.readFileSync("deployed-bundler-v2.json", "utf8"));
  const BUNDLER = ethers.getAddress(bundlerSaved.bundlerV2);
  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter);

  console.log("Bundler:", BUNDLER);
  console.log("Adapter:", ADAPTER);

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function addAdapter(address adapter, string name) external",
      "function isAdapter(address) view returns (bool)",
      "function getAdapters() view returns (address[])",
      "function getAdapterCount() view returns (uint256)",
    ],
    signer
  );

  console.log("Is adapter registered before?", await bundler.isAdapter(ADAPTER));
  console.log("Adapter count before:", (await bundler.getAdapterCount()).toString());
  console.log("Adapters before:", await bundler.getAdapters());

  console.log("\nAdding adapter...");
  const tx = await bundler.addAdapter(ADAPTER, "UniswapV3Adapter");
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt.status);

  console.log("Is adapter registered after?", await bundler.isAdapter(ADAPTER));
  console.log("Adapter count after:", (await bundler.getAdapterCount()).toString());
  console.log("Adapters after:", await bundler.getAdapters());
  console.log("Register done!");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});