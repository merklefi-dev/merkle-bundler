import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  console.log("Deploying MockOracle ETH/USD $2500...");
  const Factory = await connection.ethers.getContractFactory("MockOracle");
  const oracle = await Factory.deploy(2500 * 10 ** 8, 8);
  await oracle.waitForDeployment();
  console.log("MockOracle deployed:", await oracle.getAddress());
}

main().catch((e) => { console.error(e); process.exit(1); });

