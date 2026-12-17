import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();
  const relayer = ethers.Wallet.createRandom();
  fs.writeFileSync("frontend-next/.env.local", "RELAYER_PRIVATE_KEY=" + relayer.privateKey + "\n");
  console.log("Relayer address:", relayer.address);
  const tx = await signer.sendTransaction({ to: relayer.address, value: ethers.parseEther("0.005") });
  await tx.wait();
  console.log("Funded 0.005 ETH tx:", tx.hash);
}

main().catch((e) => { console.error(e); process.exit(1); });
