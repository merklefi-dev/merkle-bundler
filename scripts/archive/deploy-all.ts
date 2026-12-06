import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  console.log("Deploying with wallet:", signer.address);

  const WETH = ethers.getAddress("0x4c5ad485c18216aaf0d0a13dc1b1f1f76460503a");
  const TREASURY = ethers.getAddress(signer.address);
  const SWAP_ROUTER = ethers.getAddress("0xe592427a0aece92de3edee1f18e0157c05861564");
  const FACTORY = ethers.getAddress("0x1f98431c8ad98523631ae4a59f26722bd3e9e599");

  // 1. Bundler
  const Bundler = await ethers.getContractFactory("MerkleBundler");
  const bundler = await Bundler.deploy(TREASURY, WETH);
  await bundler.waitForDeployment();
  const bundlerAddress = await bundler.getAddress();
  console.log("MerkleBundler deployed to:", bundlerAddress);

  // 2. Adapter V3
  const Adapter = await ethers.getContractFactory("UniswapV3Adapter");
  const adapter = await Adapter.deploy(SWAP_ROUTER, FACTORY, WETH);
  await adapter.waitForDeployment();
  const adapterAddress = await adapter.getAddress();
  console.log("UniswapV3Adapter deployed to:", adapterAddress);

  // 3. Register
  const bundlerContract = await ethers.getContractAt("MerkleBundler", bundlerAddress, signer);
  const tx = await bundlerContract.addAdapter(adapterAddress, "Uniswap V3");
  console.log("Registering adapter, tx:", tx.hash);
  await tx.wait();
  console.log("Adapter registered DONE");
  console.log("=== COPY THESE TO first-bundle.ts ===");
  console.log("BUNDLER =", bundlerAddress);
  console.log("ADAPTER =", adapterAddress);
  console.log("WETH =", WETH);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});