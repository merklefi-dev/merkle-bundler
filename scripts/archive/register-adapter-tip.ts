import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Registering with wallet:", signer.address);

  const BUNDLER = "0x6Cc43bE818ac230131F9128eB0095A448d754884";
  const ADAPTER = "0x3958e50358beb67E88A305Cb83f8482d65608767";
  const ADAPTER_NAME = "UniswapV3Adapter";

  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = Bundler.attach(BUNDLER);

  console.log("Adding adapter:", ADAPTER);
  const tx = await bundler.addAdapter(ADAPTER, ADAPTER_NAME);
  console.log("Tx:", tx.hash);
  await tx.wait();
  console.log("Adapter registered");

  const adapters = await bundler.getAdapters();
  console.log("Adapters now:", adapters);
  console.log("Adapter count:", (await bundler.getAdapterCount()).toString());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});