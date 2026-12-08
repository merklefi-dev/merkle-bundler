import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Deploy fix, wallet:", signer.address);

  const FACTORY = "0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e";
  const PM = "0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65";
  const ROUTER = "0x101F443B4d1b059569D643917553c771E1b9663E";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const MIN_TIP = ethers.parseEther("0.000001");

  console.log("1. Deploy UniswapV3Adapter baru...");
  const Adapter = await ethers.getContractFactory("UniswapV3Adapter");
  const adapter = await Adapter.deploy(FACTORY, PM, ROUTER);
  await adapter.waitForDeployment();
  const adapterAddr = await adapter.getAddress();
  console.log("Adapter baru:", adapterAddr);

  console.log("2. Deploy MerkleBundlerV4 baru...");
  const Bundler = await ethers.getContractFactory("MerkleBundlerV4");
  const bundler = await Bundler.deploy(WETH, TREASURY, MIN_TIP);
  await bundler.waitForDeployment();
  const bundlerAddr = await bundler.getAddress();
  console.log("Bundler V4 baru:", bundlerAddr);

  console.log("3. Add adapter baru ke V4 baru...");
  const tx = await bundler.addAdapter(adapterAddr, "UniswapV3");
  console.log("addAdapter tx:", tx.hash);
  await tx.wait();
  console.log("Done. Adapter:", adapterAddr, "Bundler:", bundlerAddr);
}

main().catch((e) => { console.error(e); process.exit(1); });

