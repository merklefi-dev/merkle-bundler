import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();
  console.log("Signer:", signer.address);

  const ENTRYPOINT = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";

  const Factory = await ethers.getContractFactory("MySimpleAccountFactory", signer);
  const factory = await Factory.deploy(ENTRYPOINT);
  await factory.waitForDeployment();
  const factoryAddr = await factory.getAddress();
  console.log("SimpleAccountFactory:", factoryAddr);

  const salt = 0;
  const accountAddr = await factory.getAddress(signer.address, salt);
  console.log("Smart Account (counterfactual):", accountAddr);

  const tx = await factory.createAccount(signer.address, salt);
  await tx.wait();
  console.log("Smart Account created, tx:", tx.hash);
  console.log("Smart Account:", accountAddr);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});