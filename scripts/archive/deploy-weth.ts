import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  console.log("Deploying WETH9 with wallet:", signer.address);

  const WETH = await ethers.getContractFactory("WETH9");
  const weth = await WETH.deploy();
  await weth.waitForDeployment();

  const wethAddress = await weth.getAddress();
  console.log("WETH9 deployed to:", wethAddress);
  console.log("Copy this address for next step!");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});