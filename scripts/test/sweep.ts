import "dotenv/config";
import { ethers } from "ethers";
import * as fs from "fs";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const SENDER = "0x830840286fD4161C5C39B4d6b982c46E1A07D9e1";
const TO = "0x1F5D5eBed2Cc234b999A2e3BB860a14B2e0ab623";
const TOKENS = [
  "0x024C587AA98C7b3d4f16dF241c563EaaA62aF775",
  "0xfC5Fa66bDbececd055133875D322117BF9856fD9",
  "0xc8B6F8649EB6A1e7D02F10DcAB0986348C207A46",
  "0xCcE27E251881B3fE69bAcEd67ac6051859DD2676",
  "0x2E384cc30a6835cdD3190dCB92Fec81F86798603",
];
const ERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
  "function balanceOf(address account) external view returns (uint256)",
  "function symbol() external view returns (string)",
];

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY!, provider);
  const amount = ethers.parseEther("1");

  for (const t of TOKENS) {
    const token = new ethers.Contract(t, ERC20_ABI, wallet);
    const symbol = await token.symbol();
    const allowance = await token.allowance(wallet.address, SENDER);
    if (allowance < amount) {
      console.log("Approving " + symbol);
      const tx = await token.approve(SENDER, amount);
      await tx.wait();
    } else {
      console.log(symbol + " already approved");
    }
  }

  const artifact = JSON.parse(fs.readFileSync("artifacts/contracts/BatchSender.sol/BatchSender.json", "utf8"));
  const sender = new ethers.Contract(SENDER, artifact.abi, wallet);
  const feePerToken = await sender.feePerToken();
  const fee = feePerToken * BigInt(TOKENS.length);
  console.log("Fee total: " + ethers.formatEther(fee) + " ETH");

  const amounts = TOKENS.map(() => amount);
  const tx = await sender.sweep(TO, TOKENS, amounts, { value: fee });
  console.log("Sweep tx: " + tx.hash);
  const receipt = await tx.wait();
  console.log("Status: " + receipt.status + " gasUsed: " + receipt.gasUsed.toString());

  for (const t of TOKENS) {
    const token = new ethers.Contract(t, ERC20_ABI, provider);
    const symbol = await token.symbol();
    const bal = await token.balanceOf(TO);
    console.log(symbol + " balance at recipient: " + ethers.formatEther(bal));
  }
}

main().catch(console.error);