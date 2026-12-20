import { network } from "hardhat";

const ENTRY_POINT_V07 = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [deployer] = await ethers.getSigners();
  console.log("deployer", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("deployer ETH", ethers.formatEther(balance));

  const chain = await ethers.provider.getNetwork();
  console.log("chainId", chain.chainId.toString());
  if (chain.chainId !== 421614n) {
    throw new Error("Wrong network, expected Arbitrum Sepolia 421614");
  }

  const factory = await ethers.getContractFactory("Merkle7702Account");
  const account = await factory.deploy(ENTRY_POINT_V07);
  await account.waitForDeployment();

  const address = await account.getAddress();
  console.log("Merkle7702Account", address);
  console.log("entryPoint", await account.entryPoint());
  console.log("self", await account.self());
  console.log("domainSeparator", await account.domainSeparator());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
