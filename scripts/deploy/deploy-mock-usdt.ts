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
  console.log("Deploying MockStable with:", await signer.getAddress());

  const artifactPath = path.join(__dirname, "../../artifacts/contracts/mocks/MockStable.sol/MockStable.json");
  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const token = await factory.deploy("Mock USDT", "mUSDT", 6);
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log("Mock USDT deployed:", tokenAddress);
  console.log("decimals:", await (token as any).decimals());
  console.log("balance:", ethers.formatUnits(await (token as any).balanceOf(await signer.getAddress()), 6));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
