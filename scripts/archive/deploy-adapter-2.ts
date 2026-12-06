import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("PR 1 - Step 2 Revised: Deploy Adapter 2, wallet:", signer.address);

  const BUNDLER = "0x650C827E9bf04a911A3570D9E2F75a9276E8E42a";
  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = Bundler.attach(BUNDLER);

  // Uniswap V3 Sepolia addresses (from Uniswap docs)
  const FACTORY = "0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e";
  const POSITION_MANAGER = "0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65";
  const SWAP_ROUTER = "0xE592427A0AEce92De3Edee1F18E0157C05861564";

  console.log("Deploying UniswapV3Adapter with 3 params...");
  console.log("Factory:", FACTORY);
  console.log("PositionManager:", POSITION_MANAGER);
  console.log("SwapRouter:", SWAP_ROUTER);

  const Adapter = await ethers.getContractFactory("UniswapV3Adapter");
  const adapter = await Adapter.deploy(FACTORY, POSITION_MANAGER, SWAP_ROUTER);
  await adapter.waitForDeployment();
  const adapterAddress = await adapter.getAddress();
  console.log("Adapter 2 deployed:", adapterAddress);

  console.log("Adding Adapter to Bundler as SushiV3 (test)...");
  const tx = await bundler.addAdapter(adapterAddress, "SushiV3-Test");
  console.log("AddAdapter Tx:", tx.hash);
  await tx.wait();
  console.log("AddAdapter done");

  const count = await bundler.getAdapterCount();
  console.log("New Adapter Count:", count.toString());
  console.log("PR 1 Step 2 Revised done");
}

main().catch((e) => { console.error(e); process.exit(1); });