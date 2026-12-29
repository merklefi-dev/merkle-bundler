import "dotenv/config";
import { ethers } from "ethers";
import * as fs from "fs";

const RPC = "https://arbitrum-sepolia-rpc.publicnode.com";
const PRIVATE_KEY = process.env.PRIVATE_KEY!;
const TOKEN_ADDRESS = process.env.TOKEN_ADDRESS!;
const BATCH_SENDER_ADDRESS = process.env.BATCH_SENDER_ADDRESS!;
const CHUNK_SIZE = 300;

const ERC20_ABI = [
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
];

const BATCH_SENDER_ABI = [
  "function batchSend(address token, address[] calldata recipients, uint256[] calldata amounts) external payable",
];

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  const token = new ethers.Contract(TOKEN_ADDRESS, ERC20_ABI, wallet);
  const batchSender = new ethers.Contract(BATCH_SENDER_ADDRESS, BATCH_SENDER_ABI, wallet);

  const symbol = await token.symbol();
  const decimals = Number(await token.decimals());
  console.log(`Token: ${symbol} - Decimals: ${decimals}`);

  const lines = fs.readFileSync("recipients.txt", "utf8").split("\n").map((s) => s.trim()).filter(Boolean);
  const recipients: string[] = [];
  const amounts: bigint[] = [];
  let total = 0n;
  for (const line of lines) {
    const [to, amountStr] = line.split(",").map((s) => s.trim());
    recipients.push(to);
    const amount = ethers.parseUnits(amountStr, decimals);
    amounts.push(amount);
    total += amount;
  }
  console.log(`Total recipients: ${recipients.length} - Total amount: ${ethers.formatUnits(total, decimals)} ${symbol}`);

  const allowance = await token.allowance(wallet.address, BATCH_SENDER_ADDRESS);
  if (allowance < total) {
    console.log(`Approving ${ethers.formatUnits(total, decimals)} ${symbol}...`);
    const approveTx = await token.approve(BATCH_SENDER_ADDRESS, total);
    console.log(`Approve tx: ${approveTx.hash}`);
    await approveTx.wait();
  }

  for (let i = 0; i < recipients.length; i += CHUNK_SIZE) {
    const chunkRecipients = recipients.slice(i, i + CHUNK_SIZE);
    const chunkAmounts = amounts.slice(i, i + CHUNK_SIZE);
    console.log(`Sending chunk ${i / CHUNK_SIZE + 1} - ${chunkRecipients.length} addresses...`);
    const tx = await batchSender.batchSend(TOKEN_ADDRESS, chunkRecipients, chunkAmounts, { value: 5000000000000n * BigInt(chunkRecipients.length) });
    console.log(`Chunk tx: ${tx.hash}`);
    await tx.wait();
    console.log(`Chunk ${i / CHUNK_SIZE + 1} confirmed`);
  }

  console.log(`Done. ${recipients.length} recipients in ${Math.ceil(recipients.length / CHUNK_SIZE)} tx`);
}

main().catch(console.error);