import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();

  const SMART = "0xfB855dFCE6B45f7A5e76243bB7cbF16f8b1d3AFc";
  const FACTORY = "0x975c23F3fFE3bF74655a0B16a57BfdA015cBD034";

  const smart = new ethers.Contract(SMART, ["function entryPoint() view returns (address)"], signer);
  const factory = new ethers.Contract(FACTORY, ["function entryPoint() view returns (address)"], signer);

  console.log("Smart entryPoint:", await smart.entryPoint());
  console.log("Factory entryPoint:", await factory.entryPoint());
  console.log("Expected v0.6:", "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789");
  console.log("Expected v0.7:", "0x0000000071727De22E5E9d8BAf0edAc6f37da032");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});