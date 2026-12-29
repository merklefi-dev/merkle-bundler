import "dotenv/config";
import { ethers } from "ethers";
import * as fs from "fs";
async function main() {
  const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY!, provider);
  const artifact = JSON.parse(fs.readFileSync("artifacts/contracts/adapters/CamelotV2Adapter.sol/CamelotV2Adapter.json", "utf8"));
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const contract = await factory.deploy("0xCf4062Ee235BbeB4C7c0336ada689ed1c17547b6");
  await contract.waitForDeployment();
  console.log("CamelotV2Adapter", await contract.getAddress());
}
main().catch((e) => { console.error(e); process.exit(1); });
