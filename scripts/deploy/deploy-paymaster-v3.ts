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
  console.log("Deploying Paymaster V3 with:", myAddress);

  const ENTRY_POINT = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
  const USDC = "0xe323aba063199b4f7fa29c981de1e37557ac634f";
  const priceFeed = "0xa2f0da16fdfaf5877fda2a8605d484d8cda752c7";
  const TREASURY = "0xaaa7b67293a59c2c5440388ed7c6c2dc93a95426";
  const BUNDLER_V7 = "0x35906d5ac4dd02d748dcef54e80cf33db7d8ec50";

  const artifactPath = path.join(__dirname, "../../artifacts/contracts/MerklePaymasterV3.sol/MerklePaymasterV3.json");
  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const paymaster = await factory.deploy(ENTRY_POINT, USDC, priceFeed, TREASURY, BUNDLER_V7);
  await paymaster.waitForDeployment();
  const paymasterAddress = await paymaster.getAddress();
  console.log("Paymaster V3 deployed:", paymasterAddress);

  const depositTx = await paymaster.deposit({ value: ethers.parseEther("0.1") });
  await depositTx.wait();
  console.log("Deposited 0.1 ETH to EntryPoint");

  const deposit = await paymaster.getDeposit();
  console.log("EntryPoint deposit:", ethers.formatEther(deposit), "ETH");

  const sponsorTx = await paymaster.setSponsored(myAddress, true);
  await sponsorTx.wait();
  console.log("Sponsored:", myAddress);

  console.log("Markup:", await paymaster.markupBps(), "bps = 15 percent");
  console.log("GasShare:", await paymaster.gasShareBps(), "bps = 15 percent");
  console.log("Bundler:", await paymaster.bundler());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});