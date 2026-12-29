import "dotenv/config";
import { ethers } from "ethers";
import * as fs from "fs";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const PRIVATE_KEY = process.env.PRIVATE_KEY!;

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  console.log(`Deploying from: ${wallet.address}`);

  const artifact = JSON.parse(fs.readFileSync("artifacts/contracts/BatchSender.sol/BatchSender.json", "utf8"));
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const contract = await factory.deploy(process.env.TREASURY_ADDRESS ?? "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426");
  console.log(`Deploy tx: ${contract.deploymentTransaction()?.hash}`);
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  console.log(`BatchSender deployed to: ${address}`);
  console.log(`Add to .env: BATCH_SENDER_ADDRESS=${address}`);
}

main().catch(console.error);