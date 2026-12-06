import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  const BUNDLER = ethers.getAddress("0x8a78c7eE80FdA9169DcaFd7E104cffe5551AB08F");

  // Read newest adapter from deploy output
  const saved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const NEW_ADAPTER = ethers.getAddress(saved.adapter);
  console.log("New Adapter:", NEW_ADAPTER);
  console.log("Bundler:", BUNDLER);
  console.log("Wallet:", signer.address);

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function owner() view returns (address)",
      "function addAdapter(address adapter, string name) external",
      "function removeAdapter(address adapter) external",
      "function getAdapters() view returns (address[])",
      "function isAdapter(address) view returns (bool)",
      "function adapterName(address) view returns (string)",
    ],
    signer
  );
  console.log("Bundler owner:", await bundler.owner());
  const before = await bundler.getAdapters();
  console.log("Adapters before:", before);
  for (const a of before) {
    try {
      const n = await bundler.adapterName(a);
      console.log(`adapterName(${a}) = "${n}"`);
    } catch (e: any) {
      console.log(`adapterName(${a}) failed:`, (e?.message || "").slice(0, 200));
    }
  }
  console.log("Is new already registered:", await bundler.isAdapter(NEW_ADAPTER));

  if (await bundler.isAdapter(NEW_ADAPTER)) {
    console.log("Already registered, skip addAdapter");
    return;
  }

  // Use a unique name, old adapter already uses Uniswap / Uniswap V3
  // If Bundler rejects duplicate name, it will revert here and we try another name
  const namesToTry = ["UniswapV3-Pool", "Uniswap V3 Pool", "UniswapV3-PoolDirect"];
  let added = false;
  for (const name of namesToTry) {
    console.log(`\nTrying addAdapter(new, "${name}")...`);
    try {
      await bundler.addAdapter.staticCall(NEW_ADAPTER, name);
      console.log("Static call OK");
      const tx = await bundler.addAdapter(NEW_ADAPTER, name);
      console.log("Add tx sent:", tx.hash);
      const receipt = await tx.wait();
      console.log("Add tx status:", receipt.status);
      console.log(`Registered with name "${name}" SUCCESS`);
      added = true;
      break;
    } catch (e: any) {
      console.log(`addAdapter with "${name}" FAILED:`, (e?.reason || e?.message || "").slice(0, 300));
    }
  }

  if (!added) {
    throw new Error("All addAdapter name attempts failed");
  }

  console.log("\nAdapters after:", await bundler.getAdapters());
  console.log("Is new registered now:", await bundler.isAdapter(NEW_ADAPTER));
  console.log("New adapter name:", await bundler.adapterName(NEW_ADAPTER));
  console.log("New adapter registered SUCCESS");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});