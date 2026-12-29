import "dotenv/config";
import { ethers } from "ethers";
import * as fs from "fs";
async function main() {
  const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY!, provider);
  const artifact = JSON.parse(fs.readFileSync("artifacts/contracts/adapters/PancakeV3Adapter.sol/PancakeV3Adapter.json", "utf8"));
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const contract = await factory.deploy(
    "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
    "0x46A15B0b27311cedF172AB29E4f4766fbE7F4364",
    "0x1b81D678ffb9C0263b24A97847620C99d213eB14",
    "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a"
  );
  await contract.waitForDeployment();
  console.log("PancakeV3Adapter", await contract.getAddress());
}
main().catch((e) => { console.error(e); process.exit(1); });
