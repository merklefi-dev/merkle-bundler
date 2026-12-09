import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();
  const PAYMASTER = "0xB605e7EEa81992eA5d15CFbEAcD3Df086566EbDf";
  const SMART = "0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2";
  const OLD_SMART = "0xfB855dFCE6B45f7A5e76243bB7cbF16f8b1d3AFc";
  const paymaster = new ethers.Contract(PAYMASTER, ["function isSponsored(address) view returns (bool)", "function setSponsored(address account, bool sponsored)"], signer);
  console.log("Smart06 sponsored:", await paymaster.isSponsored(SMART));
  console.log("Old Smart sponsored:", await paymaster.isSponsored(OLD_SMART));
  if (!(await paymaster.isSponsored(SMART))) {
    const tx = await paymaster.setSponsored(SMART, true);
    console.log("SetSponsored tx:", tx.hash);
    await tx.wait();
    console.log("Smart06 sponsored after:", await paymaster.isSponsored(SMART));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});