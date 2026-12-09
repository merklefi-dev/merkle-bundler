import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();
  const SMART = "0xfB855dFCE6B45f7A5e76243bB7cbF16f8b1d3AFc";
  const tx = await signer.sendTransaction({ to: SMART, value: ethers.parseEther("0.01") });
  await tx.wait();
  console.log("Fund ETH tx:", tx.hash);
  const bal = await ethers.provider.getBalance(SMART);
  console.log("Smart ETH:", ethers.formatEther(bal));
  const fee = await ethers.provider.getFeeData();
  console.log("maxFeePerGas:", fee.maxFeePerGas?.toString(), "wei =", ethers.formatUnits(fee.maxFeePerGas ?? 0n, "gwei"), "gwei");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});