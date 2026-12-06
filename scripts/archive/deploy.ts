import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  console.log("Deploying adapter with wallet:", signer.address);

  const BUNDLER = ethers.getAddress("0xC464da097ce7C713672D565594AB68E8C3b476BD");
  const WETH = ethers.getAddress("0x4976dc88f24cb5a4ecb73fbfa2369b4e940d83ff");
  const SWAP_ROUTER = ethers.getAddress("0xE592427A0AEce92De3Edee1F18E0157C05861564");
  const FACTORY = ethers.getAddress("0x1F98431c8aD98523631AE4a59f26722bD3e9e599");

  const Adapter = await ethers.getContractFactory("UniswapV3Adapter");
  const adapter = await Adapter.deploy(SWAP_ROUTER, FACTORY, WETH);
  await adapter.waitForDeployment();

  const adapterAddress = await adapter.getAddress();
  console.log("UniswapV3Adapter deployed to:", adapterAddress);

  const bundler = await ethers.getContractAt("MerkleBundler", BUNDLER, signer);
  const tx = await bundler.addAdapter(adapterAddress, "Uniswap V3");
  console.log("Registering adapter, tx:", tx.hash);
  await tx.wait();
  console.log("Adapter registered to Bundler DONE");
  console.log("Copy this address to scripts/first-bundle.ts:", adapterAddress);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});