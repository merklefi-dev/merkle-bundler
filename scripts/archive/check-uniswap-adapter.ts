import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const OLD = "0x3958e50358beb67E88A305Cb83f8482d65608767";
  const adapter = await ethers.getContractAt("UniswapV3Adapter", OLD);
  console.log("Factory:", await adapter.factory());
  console.log("PositionManager:", await adapter.positionManager());
  console.log("SwapRouter:", await adapter.swapRouter());
}

main().catch((e) => { console.error(e); process.exit(1); });