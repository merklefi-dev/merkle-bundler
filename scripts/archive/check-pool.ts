import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const POOL_10000 = "0x9f53E0AC9663807cF177b13feA5ceBa40c8f8621";
  const POOL_ABI = ["function liquidity() external view returns (uint128)", "function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)"];
  const pool = new ethers.Contract(POOL_10000, POOL_ABI, ethers.provider);
  console.log("Pool 10000 liquidity:", (await pool.liquidity()).toString());
  const slot0 = await pool.slot0();
  console.log("Pool 10000 sqrtPrice:", slot0[0].toString(), "tick:", slot0[1].toString());
}

main().catch((e) => { console.error(e); process.exit(1); });