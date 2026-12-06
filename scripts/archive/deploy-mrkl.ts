import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  console.log("Deploying MRKL with wallet:", signer.address);

  const MRKL = await ethers.getContractFactory("MRKL");
  const mrkl = await MRKL.deploy();
  await mrkl.waitForDeployment();

  const mrklAddress = await mrkl.getAddress();
  console.log("MRKL deployed to:", mrklAddress);
  console.log("Supply: 1,000,000 MRKL minted to deployer");
  console.log("Copy this address for pool creation");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});