import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  const POOL_10000 = "0x9f53E0AC9663807cF177b13feA5ceBa40c8f8621";
  const POOL_3000 = "0x9e3C1f2CF2810e615C307E7C19fED88b1cd23b97";

  const POOL_ABI = [
    "function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)",
    "function liquidity() external view returns (uint128)",
    "function tickSpacing() external view returns (int24)"
  ];

  for (const [name, addr] of [["10000", POOL_10000], ["3000", POOL_3000]]) {
    const pool = new ethers.Contract(addr, POOL_ABI, signer);
    const slot0 = await pool.slot0();
    const liq = await pool.liquidity();
    const spacing = await pool.tickSpacing();
    console.log(`--- Pool ${name} ---`);
    console.log("Current tick:", slot0.tick.toString());
    console.log("Liquidity:", liq.toString());
    console.log("TickSpacing:", spacing.toString());
    console.log("Bundle 6 range: ", name === "10000" ? "68800 - 69200" : "0 - 887220");
    console.log("Tick di dalam range?", name === "10000" ? (slot0.tick >= 68800 && slot0.tick <= 69200) : (slot0.tick >= 0 && slot0.tick <= 887220));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });