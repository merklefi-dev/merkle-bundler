import "dotenv/config";
import { ethers } from "ethers";
import { BUNDLER_V4 } from "../constants";
async function main() {
  const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
  const signer = new ethers.Wallet(process.env.PRIVATE_KEY as string, provider);
  const TK = "0x157be6124F94d7c76Afca912DA10E32AFdE67152";
  const token = new ethers.Contract(TK, ["function approve(address spender, uint256 amount) returns (bool)"], signer);
  const tx = await token.approve(BUNDLER_V4, ethers.MaxUint256);
  console.log("APPROVE TK SUKSES", tx.hash);
  await tx.wait();
}
main().catch((e) => { console.error(e); process.exit(1); });