import "dotenv/config";
import { ethers } from "ethers";
const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const PRIVATE_KEY = process.env.PRIVATE_KEY || "";
const PAYMASTER = "0xB605e7EEa81992eA5d15CFbEAcD3Df086566EbDf";
async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  const pm = new ethers.Contract(PAYMASTER, ["function deposit() payable", "function getDeposit() view returns (uint256)"], wallet);
  console.log("Deposit before:", (await pm.getDeposit()).toString());
  const tx = await pm.deposit({ value: ethers.parseEther("0.02") });
  const rc = await tx.wait();
  console.log("Topup 0.02 ETH OK tx:", rc.hash);
  console.log("Deposit after:", (await pm.getDeposit()).toString());
}
main().catch((e) => { console.error(e); process.exit(1); }); 