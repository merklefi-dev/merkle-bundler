import "dotenv/config";
import { ethers } from "ethers";
import * as fs from "fs";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const PRIVATE_KEY = process.env.PRIVATE_KEY!;

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  console.log(`Deploying from: ${wallet.address}`);
  const artifact = JSON.parse(fs.readFileSync("artifacts/contracts/MerkleMetadataRegistry.sol/MerkleMetadataRegistry.json", "utf8"));
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const contract = await factory.deploy();
  console.log(`Deploy tx: ${contract.deploymentTransaction()?.hash}`);
  await contract.waitForDeployment();
  console.log(`MerkleMetadataRegistry deployed to: ${await contract.getAddress()}`);
}

main().catch(console.error);
