import "dotenv/config";
import { ethers } from "ethers";
import * as fs from "fs";
async function main() {
  const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY!, provider);
  const artifact = JSON.parse(fs.readFileSync("artifacts/contracts/adapters/UniswapV3Adapter.sol/UniswapV3Adapter.json", "utf8"));
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const contract = await factory.deploy(
    "0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e",
    "0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65",
    "0x101F443B4d1b059569D643917553c771E1b9663E"
  );
  await contract.waitForDeployment();
  console.log("UniswapV3Adapter", await contract.getAddress());
}
main().catch((e) => { console.error(e); process.exit(1); });
