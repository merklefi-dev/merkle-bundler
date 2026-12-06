import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const a = await ethers.getContractAt("UniswapV3Adapter", "0x8Dac8714446C5A897C64dD26f003fE1e2b91C09e");
  console.log("factory:", await a.factory());
  console.log("positionManager:", await a.positionManager());
  console.log("swapRouter:", await a.swapRouter());
}

main().catch((e) => { console.error(e); process.exit(1); });