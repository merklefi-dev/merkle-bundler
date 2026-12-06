import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Deploying Bundler V2 with PULL + Auto-sweep, wallet:", signer.address);

  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const TREASURY = signer.address;
  const TIP = ethers.parseEther("0.000005");

  const Factory = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = await Factory.deploy(WETH, TREASURY, TIP);
  await bundler.waitForDeployment();
  const bundlerAddress = await bundler.getAddress();
  console.log("Bundler V2 deployed:", bundlerAddress);

  fs.writeFileSync(
    "deployed-bundler-v2.json",
    JSON.stringify({ bundlerV2: bundlerAddress, weth: WETH, treasury: TREASURY }, null, 2)
  );
  console.log("Saved to deployed-bundler-v2.json");

  const savedAdapter = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(savedAdapter.adapter);
  console.log("Registering Adapter:", ADAPTER, "to V2...");
  const tx = await bundler.addAdapter(ADAPTER, "UniswapV3-Pool");
  console.log("Add tx:", tx.hash);
  await tx.wait();
  console.log("Adapter registered to V2 SUCCESS");
  console.log("Adapters:", await bundler.getAdapters());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});