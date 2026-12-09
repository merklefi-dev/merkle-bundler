import "dotenv/config";
import { ethers } from "ethers";
const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const PRIVATE_KEY = process.env.PRIVATE_KEY || "";
const SMART_ACCOUNT = "0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2";
const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  const usdc = new ethers.Contract(USDC, ["function transfer(address,uint256) returns (bool)", "function balanceOf(address) view returns (uint256)"], wallet);
  console.log("EOA USDC before:", (await usdc.balanceOf(wallet.address)).toString());
  console.log("SA USDC before:", (await usdc.balanceOf(SMART_ACCOUNT)).toString());
  const tx = await usdc.transfer(SMART_ACCOUNT, ethers.parseUnits("100", 18));
  const rc = await tx.wait();
  console.log("Fund 100 USDC OK tx:", rc.hash);
  console.log("SA USDC after:", (await usdc.balanceOf(SMART_ACCOUNT)).toString());
}
main().catch((e) => { console.error(e); process.exit(1); });