import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Deploy Bundler V4 with CREATE_POOL, wallet:", signer.address);

  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const MIN_TIP = ethers.parseEther("0.000001");

  const Bundler = await ethers.getContractFactory("MerkleBundlerV4");
  const bundler = await Bundler.deploy(WETH, TREASURY, MIN_TIP);
  await bundler.waitForDeployment();
  const bundlerAddress = await bundler.getAddress();
  console.log("MerkleBundlerV4:", bundlerAddress);

  const treasury = await bundler.treasury();
  const minTip = await bundler.minTip();
  console.log("Treasury:", treasury);
  console.log("Treasury match:", treasury.toLowerCase() === TREASURY.toLowerCase());
  console.log("MinTip:", ethers.formatEther(minTip), "ETH");
  console.log("ACTION_CREATE_POOL:", await bundler.ACTION_CREATE_POOL());
  console.log("MAX_USER_ACTIONS:", await bundler.MAX_USER_ACTIONS());

  console.log("Deploy done, V4:", bundlerAddress);
}

main().catch((e) => { console.error(e); process.exit(1); });


