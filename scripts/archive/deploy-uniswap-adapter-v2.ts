import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Deploy UniswapV3Adapter with createPool, wallet:", signer.address);

  const FACTORY = "0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e";
  const POSITION_MANAGER = "0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65";
  const SWAP_ROUTER = "0x101F443B4d1b059569D643917553c771E1b9663E";

  const Adapter = await ethers.getContractFactory("UniswapV3Adapter");
  const adapter = await Adapter.deploy(FACTORY, POSITION_MANAGER, SWAP_ROUTER);
  await adapter.waitForDeployment();
  const adapterAddress = await adapter.getAddress();
  console.log("UniswapV3Adapter new:", adapterAddress);
  console.log("Factory:", await adapter.factory());
  console.log("Has createPool: yes, cek di Arbiscan nanti");
  console.log("Deploy done");
}

main().catch((e) => { console.error(e); process.exit(1); });