import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Updating MinTip with wallet:", signer.address);

  const BUNDLER = "0x6Cc43bE818ac230131F9128eB0095A448d754884";

  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = Bundler.attach(BUNDLER);

  const oldMinTip = await bundler.minTip();
  console.log("Old MinTip:", oldMinTip.toString(), "=", ethers.formatEther(oldMinTip), "ETH");

  const newMinTip = ethers.parseEther("0.000002");
  console.log("New MinTip:", newMinTip.toString(), "=", ethers.formatEther(newMinTip), "ETH", "= Rp 57");

  const tx = await bundler.setMinTip(newMinTip);
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt?.status);

  const updated = await bundler.minTip();
  console.log("MinTip sekarang:", updated.toString(), "=", ethers.formatEther(updated), "ETH");
  console.log("Done - MinTip turun dari 0.000005 jadi 0.000002");
}

main().catch((e) => { console.error(e); process.exit(1); });