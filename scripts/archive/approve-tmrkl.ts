import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  const BUNDLER = "0xD595BA6a220aA5614379e8442E17e3857D7901BD";
  const TMRKL = "0xDc171E78b7AA3CAAa92E8e5C196A373ACD9aa955";
  const token = await ethers.getContractAt("MerkleToken", TMRKL);

  const tx = await token.approve(BUNDLER, ethers.parseEther("1000000"));
  console.log("Approve tx:", tx.hash);
  await tx.wait();
  const allowance = await token.allowance(signer.address, BUNDLER);
  console.log("Allowance to Bundler:", ethers.formatEther(allowance), "TMRKL");
}

main().catch((e) => { console.error(e); process.exit(1); });