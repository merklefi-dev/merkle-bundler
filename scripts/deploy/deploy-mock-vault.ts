import { ethers } from "ethers";
import * as dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || "https://sepolia-rollup.arbitrum.io/rpc");
  const signer = new ethers.Wallet(process.env.PRIVATE_KEY as string, provider);
  console.log("Deploying MockVault with:", await signer.getAddress());

  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";

  const artifactPath = path.join(__dirname, "../../artifacts/contracts/MockVault.sol/MockVault.json");
  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const vault = await factory.deploy(USDC);
  await vault.waitForDeployment();
  const vaultAddress = await vault.getAddress();
  console.log("MockVault deployed:", vaultAddress);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});