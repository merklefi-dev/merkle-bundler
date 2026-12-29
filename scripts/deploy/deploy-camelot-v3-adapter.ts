import "dotenv/config";
import { ethers } from "ethers";
import * as fs from "fs";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY!, provider);
  const artifact = JSON.parse(fs.readFileSync("artifacts/contracts/adapters/CamelotV3Adapter.sol/CamelotV3Adapter.json", "utf8"));
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const contract = await factory.deploy(
    "0xaA37Bea711D585478E1c04b04707cCb0f10D762a",
    "0x79EA6cB3889fe1FC7490A1C69C7861761d882D4A"
  );
  await contract.waitForDeployment();
  console.log("CamelotV3Adapter", await contract.getAddress());
}
main().catch((e) => { console.error(e); process.exit(1); });
