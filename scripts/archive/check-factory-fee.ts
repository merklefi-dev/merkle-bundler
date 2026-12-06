import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const FACTORY = "0xf7463C2A24ADFAD718Cd3E5833aCed3810917339";
  const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const OWNER = "0xFF410D72e142293e052e0620e3a971B7dd5C2259";

  const factory = await ethers.getContractAt("MerkleTokenFactory", FACTORY);

  console.log("Factory balance:", ethers.formatEther(await ethers.provider.getBalance(FACTORY)), "ETH");
  console.log("Treasury balance:", ethers.formatEther(await ethers.provider.getBalance(TREASURY)), "ETH");
  console.log("Owner wallet balance:", ethers.formatEther(await ethers.provider.getBalance(OWNER)), "ETH");

  try {
    console.log("Creation fee:", ethers.formatEther(await factory.creationFee()), "ETH");
  } catch { console.log("creationFee() not found"); }

  try {
    console.log("Fee recipient:", await factory.feeRecipient());
  } catch { console.log("feeRecipient() not found"); }

  try {
    console.log("Treasury in factory:", await factory.treasury());
  } catch { console.log("treasury() not found"); }

  try {
    console.log("Admin:", await factory.admin());
  } catch { console.log("admin() not found"); }
}

main().catch((e) => { console.error(e); process.exit(1); });
