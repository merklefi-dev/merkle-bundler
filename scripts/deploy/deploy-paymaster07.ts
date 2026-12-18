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
  const myAddress = await signer.getAddress();
  console.log("Deploying Paymaster V4 (EntryPoint v0.7) with:", myAddress);

  const ENTRY_POINT_V07 = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";
  const USDC = "0xe323aba063199b4f7fa29c981de1e37557ac634f";
  const priceFeed = "0xa2f0da16fdfaf5877fda2a8605d484d8cda752c7";
  const TREASURY = "0xaaa7b67293a59c2c5440388ed7c6c2dc93a95426";
  const BUNDLER_V8 = "0x4EaC5DA2c4831521d26b526fe80C51F041e574c4";

  const artifactPath = path.join(__dirname, "../../artifacts/contracts/MerklePaymaster07.sol/MerklePaymasterV4.json");
  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const paymaster: any = await factory.deploy(ENTRY_POINT_V07, USDC, priceFeed, TREASURY, BUNDLER_V8);
  await paymaster.waitForDeployment();
  const paymasterAddress = await paymaster.getAddress();
  console.log("Paymaster V4 deployed:", paymasterAddress);

  const depositTx = await paymaster.deposit({ value: ethers.parseEther("0.02") });
  await depositTx.wait();
  console.log("Deposited 0.02 ETH to EntryPoint v0.7");

  const deposit = await paymaster.getDeposit();
  console.log("EntryPoint deposit:", ethers.formatEther(deposit), "ETH");
  console.log("Markup:", await paymaster.markupBps(), "bps");
  console.log("GasShare:", await paymaster.gasShareBps(), "bps");
  console.log("Bundler:", await paymaster.bundler());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});