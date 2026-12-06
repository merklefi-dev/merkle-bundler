import "dotenv/config";
import { ethers } from "ethers";
async function main() {
  const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
  const signer = new ethers.Wallet(process.env.PRIVATE_KEY as string, provider);
  const FACTORY = "0xC2F679445aa4d950959455B36a490872A4Dbd0d7";
  const factory = new ethers.Contract(FACTORY, ["function createToken(string name, string symbol, uint256 initialSupply, uint8 decimals_, bool mintable, string logoURI) payable returns (address)"], signer);
  const tx = await factory.createToken("Merkle Test Token", "MTK2", ethers.parseEther("1000000"), 18, true, "https://merklefi.xyz/logo.png", { value: ethers.parseEther("0.001") });
  console.log("CREATE_TOKEN SUKSES", tx.hash);
  const r = await tx.wait();
  console.log("status", r?.status);
}
main().catch((e) => { console.error(e); process.exit(1); });