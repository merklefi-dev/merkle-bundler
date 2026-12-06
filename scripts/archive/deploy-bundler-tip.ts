import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  console.log("Deploying MerkleBundlerV2 with wallet:", signer.address);

  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const TREASURY = "0xFF410D72e142293e052e0620e3a971B7dd5C2259";
  const MIN_TIP = ethers.parseEther("0.000005");

  console.log("WETH:", WETH);
  console.log("Treasury:", TREASURY);
  console.log("MinTip:", MIN_TIP.toString());

  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = await Bundler.deploy(WETH, TREASURY, MIN_TIP);
  await bundler.waitForDeployment();

  const bundlerAddress = await bundler.getAddress();
  console.log("MerkleBundlerV2 deployed to:", bundlerAddress);
  console.log("MinTip onchain:", (await bundler.minTip()).toString());
  console.log("Copy this address for adapter registration");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});