import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Add PancakeV3 (skip remove, removeAdapter bug di kontrak), wallet:", signer.address);

  const BUNDLER = "0x650C827E9bf04a911A3570D9E2F75a9276E8E42a";
  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = Bundler.attach(BUNDLER);

  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  // SKIP removeAdapter, soalnya di MerkleBundler.sol line 96-97 ada bug:
  // require(isAdapter) + require(!isAdapter) = selalu revert, gak bisa remove
  console.log("Skip remove Sushi duplikat, fungsi removeAdapter bug di kontrak, biarin aja dulu");

  const PANCAKE_FACTORY = "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865";
  const PANCAKE_NPM = "0x46A15B0b27311cedF172AB29E4f4766fbE7F4364";
  const PANCAKE_ROUTER = "0x1b81D678ffb9C0263b24A97847620C99d213eB14";
  console.log("PANCAKE_NPM len:", PANCAKE_NPM.length, "(harusnya 42)");

  console.log("Deploying PancakeV3Adapter...");
  const Pancake = await ethers.getContractFactory("PancakeV3Adapter");
  const pancake = await Pancake.deploy(PANCAKE_FACTORY, PANCAKE_NPM, PANCAKE_ROUTER, WETH);
  await pancake.waitForDeployment();
  const pancakeAddr = await pancake.getAddress();
  console.log("PancakeV3Adapter deployed:", pancakeAddr);

  const txAddPancake = await bundler.addAdapter(pancakeAddr, "PancakeV3");
  console.log("Add Pancake Tx:", txAddPancake.hash);
  await txAddPancake.wait();
  console.log("Add Pancake done");

  const adapters = await bundler.getAdapters();
  console.log("Total Adapter sekarang:", adapters.length);
  for (let i = 0; i < adapters.length; i++) {
    const name = await bundler.adapterName(adapters[i]);
    console.log(`DEX ${i}: ${adapters[i]} - ${name}`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });