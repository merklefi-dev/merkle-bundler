import { ethers } from "ethers";
import * as dotenv from "dotenv";

dotenv.config();

const BUNDLER_ADDRESS = "0x6Cc43bE818ac230131F9128eB0095A448d754884";
const NEW_MIN_TIP = ethers.parseEther("0.000001"); // 0.000001 ETH

const ABI = [
  "function minTip() view returns (uint256)",
  "function setMinTip(uint256 _newMinTip) external",
];

async function main() {
  const rpcUrl = process.env.ARBITRUM_SEPOLIA_RPC_URL || "https://sepolia-rollup.arbitrum.io/rpc";
  const privateKey = process.env.PRIVATE_KEY;
  if (!privateKey) {
    throw new Error("PRIVATE_KEY not found in .env");
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const signer = new ethers.Wallet(privateKey, provider);
  console.log("Signer:", signer.address);

  const bundler = new ethers.Contract(BUNDLER_ADDRESS, ABI, signer);

  const oldMinTip = await bundler.minTip();
  console.log("Old minTip:", ethers.formatEther(oldMinTip), "ETH");

  const tx1 = await bundler.setMinTip(NEW_MIN_TIP);
  console.log("setMinTip tx:", tx1.hash);
  await tx1.wait();
  console.log("minTip updated");

  const finalMinTip = await bundler.minTip();
  console.log("Final minTip:", ethers.formatEther(finalMinTip), "ETH");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});


