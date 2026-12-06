import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Deploy with wallet:", signer.address);

  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const TREASURY = signer.address;
  const MIN_TIP = ethers.parseEther("0.000001");
  const ADAPTER = "0x3958e50358beb67E88A305Cb83f8482d65608767";
  const ADAPTER_NAME = "UniswapV3";

  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = await Bundler.deploy(WETH, TREASURY, MIN_TIP);
  await bundler.waitForDeployment();
  const bundlerAddress = await bundler.getAddress();
  console.log("New Bundler:", bundlerAddress);

  const minTip = await bundler.minTip();
  const baseTip = await bundler.baseTip();
  const perActionTip = await bundler.perActionTip();
  const gasShareBps = await bundler.gasShareBps();
  console.log("minTip:", ethers.formatEther(minTip), "ETH");
  console.log("baseTip:", ethers.formatEther(baseTip), "ETH");
  console.log("perActionTip:", ethers.formatEther(perActionTip), "ETH");
  console.log("gasShareBps:", gasShareBps.toString());

  const tx = await bundler.addAdapter(ADAPTER, ADAPTER_NAME);
  console.log("addAdapter tx:", tx.hash);
  await tx.wait();
  console.log("Adapter registered:", ADAPTER);

  const preview = await bundler.previewDynamicTip(5, ethers.parseEther("0.000008"));
  console.log("previewDynamicTip 5 actions:", ethers.formatEther(preview), "ETH");

  console.log("Deploy done, new Bundler:", bundlerAddress);
}

main().catch((e) => { console.error(e); process.exit(1); });