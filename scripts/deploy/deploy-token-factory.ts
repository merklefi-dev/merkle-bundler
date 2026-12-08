import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Deploy Token Factory with TIP, wallet:", signer.address);

  const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const Factory = await ethers.getContractFactory("MerkleTokenFactory");
  const factory = await Factory.deploy(TREASURY);
  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();
  console.log("MerkleTokenFactory:", factoryAddress);

  const treasury = await factory.treasury();
  const fee = await factory.creationFee();
  console.log("Treasury:", treasury);
  console.log("CreationFee:", ethers.formatEther(fee), "ETH");
  console.log("Token count:", (await factory.getTokenCount()).toString());

  console.log("Deploy done, Factory:", factoryAddress);
}

main().catch((e) => { console.error(e); process.exit(1); });

