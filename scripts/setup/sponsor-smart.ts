import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();
  const PAYMASTER = "0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d";
  const ENTRYPOINT = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
  const SMART = "0x550e52Bd341e2545caa5d552E538401bB4199642";
  const pm = new ethers.Contract(PAYMASTER, [
    "function owner() view returns (address)",
    "function isSponsored(address) view returns (bool)",
    "function setSponsored(address,bool) external",
  ], signer);
  console.log("Paymaster owner:", await pm.owner());
  console.log("Signer:", signer.address);
  const ep = new ethers.Contract(ENTRYPOINT, ["function balanceOf(address) view returns (uint256)"], signer);
  console.log("Paymaster deposit ETH:", ethers.formatEther(await ep.balanceOf(PAYMASTER)));
  if (!(await pm.isSponsored(SMART))) {
    const tx = await pm.setSponsored(SMART, true);
    await tx.wait();
    console.log("Sponsored tx:", tx.hash);
  }
  console.log("isSponsored:", await pm.isSponsored(SMART));
}

main().catch((e) => { console.error(e); process.exit(1); });
