import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();
  console.log("Signer:", signer.address);

  const FACTORY = "0x975c23F3fFE3bF74655a0B16a57BfdA015cBD034";
  const factory = await ethers.getContractAt("MySimpleAccountFactory", FACTORY, signer);

  const salt = 0;
  const accountAddr = await factory["getAddress(address,uint256)"](signer.address, salt);
  console.log("Smart Account:", accountAddr);

  const code = await ethers.provider.getCode(accountAddr);
  console.log("Smart Account code length:", code.length);
  console.log("Deployed:", code !== "0x" ? "YES" : "NO");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});