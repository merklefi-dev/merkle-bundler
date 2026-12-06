import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Check adapters, wallet:", signer.address);

  const OLD_BUNDLER = "0x650C827E9bf04a911A3570D9E2F75a9276E8E42a";
  const oldBundler = await ethers.getContractAt("MerkleBundlerV2", OLD_BUNDLER);
  const adapters = await oldBundler.getAdapters();
  console.log("Old Bundler adapters count:", adapters.length);
  for (let i = 0; i < adapters.length; i++) {
    const name = await oldBundler.adapterName(adapters[i]);
    console.log(i, name, adapters[i]);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
