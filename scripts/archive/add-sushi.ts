import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Add SushiV3 beneran, wallet:", signer.address);

  const BUNDLER = "0x650C827E9bf04a911A3570D9E2F75a9276E8E42a";
  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = Bundler.attach(BUNDLER);

  const SUSHI_FACTORY = "0xc35DADB65012eC5796536bD9864eD8773aBc74C4";
  const SUSHI_NPM = "0xf0cbce1942a68beb3d1b73f0dd86c8dcc363ef49";
  const SUSHI_ROUTER = "0xE592427A0AEce92De3Edee1F18E0157C05861564";
  console.log("SUSHI_ROUTER len:", SUSHI_ROUTER.length, "(harusnya 42)");

  console.log("Deploying SushiV3Adapter...");
  const Sushi = await ethers.getContractFactory("UniswapV3Adapter");
  const sushi = await Sushi.deploy(SUSHI_FACTORY, SUSHI_NPM, SUSHI_ROUTER);
  await sushi.waitForDeployment();
  const sushiAddr = await sushi.getAddress();
  console.log("SushiV3Adapter deployed:", sushiAddr);

  const tx = await bundler.addAdapter(sushiAddr, "SushiV3");
  console.log("Add Sushi Tx:", tx.hash);
  await tx.wait();
  console.log("Add Sushi done");

  const adapters = await bundler.getAdapters();
  console.log("Total Adapter sekarang:", adapters.length);
  for (let i = 0; i < adapters.length; i++) {
    const name = await bundler.adapterName(adapters[i]);
    console.log(`DEX ${i}: ${adapters[i]} - ${name}`);
  }
  console.log("Pilihan B BERES - 5 DEX beneran");
}

main().catch((e) => { console.error(e); process.exit(1); });