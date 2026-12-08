import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();
  console.log("Signer:", signer.address);

  const MockToken = await ethers.getContractFactory("MockToken");

  const nvdax = await MockToken.deploy("NVIDIA xStock Mock", "NVDAx");
  await nvdax.waitForDeployment();
  console.log("Mock NVDAx:", await nvdax.getAddress());

  const usdc = await MockToken.deploy("USD Coin Mock", "USDC");
  await usdc.waitForDeployment();
  console.log("Mock USDC:", await usdc.getAddress());

  const spyx = await MockToken.deploy("SP500 xStock Mock", "SPYx");
  await spyx.waitForDeployment();
  console.log("Mock SPYx:", await spyx.getAddress());

  const tslax = await MockToken.deploy("Tesla xStock Mock", "TSLAx");
  await tslax.waitForDeployment();
  console.log("Mock TSLAx:", await tslax.getAddress());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

