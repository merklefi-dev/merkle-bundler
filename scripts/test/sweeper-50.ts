import "dotenv/config";
import { ethers } from "ethers";
import * as fs from "fs";
const RPC = "https://arbitrum-sepolia-rpc.publicnode.com";
const SENDER = "0x830840286fD4161C5C39B4d6b982c46E1A07D9e1";
const TO = "0x1F5D5eBed2Cc234b999A2e3BB860a14B2e0ab623";
const WALLET = "0xFF410D72e142293e052e0620e3a971B7dd5C2259";
const N = 50;
const ABI = ["function approve(address,uint256) returns (bool)", "function allowance(address,address) view returns (uint256)", "function symbol() view returns (string)"];
async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY!, provider);
  const tokens: string[] = JSON.parse(fs.readFileSync("tokens50.json", "utf8").replace(String.fromCharCode(65279), ""));



  console.log("Tokens: " + tokens.length);
  const amount = ethers.parseEther("1");
  let done = 0;
  for (const t of tokens) {
    const token = new ethers.Contract(t, ABI, wallet);
    const allow = await token.allowance(wallet.address, SENDER);
    if (allow < amount) { const tx = await token.approve(SENDER, amount); await tx.wait(); }
    done++; console.log("Approved " + done + "/" + tokens.length);
  }
  const artifact = JSON.parse(fs.readFileSync("artifacts/contracts/BatchSender.sol/BatchSender.json", "utf8"));
  const sender = new ethers.Contract(SENDER, artifact.abi, wallet);
  const fee = (await sender.feePerToken()) * BigInt(tokens.length);
  console.log("Fee: " + ethers.formatEther(fee) + " ETH");
  const amounts = tokens.map(() => amount);
  const tx = await sender.sweep(TO, tokens, amounts, { value: fee });
  console.log("Sweep tx: " + tx.hash);
  const receipt = await tx.wait();
  console.log("Status: " + receipt.status + " gasUsed: " + receipt.gasUsed.toString());
}
main().catch(console.error);
