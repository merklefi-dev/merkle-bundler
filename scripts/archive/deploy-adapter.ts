import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Deploy adapter V2 fix, wallet:", signer.address);

  const FACTORY = ethers.getAddress("0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e");
  const POSITION_MANAGER = ethers.getAddress("0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65");
  const SWAP_ROUTER = ethers.getAddress("0x101F443B4d1b059569D643917553c771E1b9663E");

  console.log("Factory:", FACTORY);
  console.log("PositionManager:", POSITION_MANAGER);
  console.log("SwapRouter02:", SWAP_ROUTER);

  const Adapter = await ethers.getContractFactory("UniswapV3Adapter", signer);
  const adapter = await Adapter.deploy(FACTORY, POSITION_MANAGER, SWAP_ROUTER);
  await adapter.waitForDeployment();
  const addr = await adapter.getAddress();
  console.log("New adapter deployed:", addr);

  fs.writeFileSync("deployed-adapter.json", JSON.stringify({ adapter: addr }, null, 2));
  console.log("Saved to deployed-adapter.json");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});