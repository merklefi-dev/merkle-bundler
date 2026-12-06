import { ethers } from "ethers";
import * as fs from "fs";
import * as dotenv from "dotenv";
dotenv.config();
async function main() {
  const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY!, provider);
  console.log("Deployer:", wallet.address);
  const bundlerAddress = ethers.getAddress("0x890fe7d0681866a68cf9fb1409ab0bb96613f90d");
  const uniAddress = ethers.getAddress("0xd464030586a86613e90f0e33cb712ec5e24afbc5");
  const sushiAddress = ethers.getAddress("0x92b3f5d9c1014645163da76b945c0081114bfe29");
  const bundlerJson = JSON.parse(fs.readFileSync("artifacts/contracts/MerkleBundler.sol/MerkleBundler.json", "utf8"));
  const bundler: any = new ethers.Contract(bundlerAddress, bundlerJson.abi, wallet);
  console.log("Bundler:", bundlerAddress);
  console.log("Uni:", uniAddress);
  console.log("Sushi:", sushiAddress);
  console.log("Setting Uni adapter...");
  const tx1 = await bundler.setAdapter(uniAddress, true);
  await tx1.wait();
  console.log("Uni allowed:", tx1.hash);
  console.log("Setting Sushi adapter...");
  const tx2 = await bundler.setAdapter(sushiAddress, true);
  await tx2.wait();
  console.log("Sushi allowed:", tx2.hash);
  console.log("Adapters allowed");
}
main().catch((e) => { console.error(e); process.exit(1); });