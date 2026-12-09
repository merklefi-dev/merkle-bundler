import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();
  const PAYMASTER = "0xB605e7EEa81992eA5d15CFbEAcD3Df086566EbDf";
  const paymaster = new ethers.Contract(PAYMASTER, ["function deposit() payable", "function getDeposit() view returns (uint256)"], signer);
  console.log("Deposit before:", ethers.formatEther(await paymaster.getDeposit()));
  const tx = await paymaster.deposit({ value: ethers.parseEther("0.012") });
  console.log("Deposit tx:", tx.hash);
  await tx.wait();
  console.log("Deposit after:", ethers.formatEther(await paymaster.getDeposit()));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});