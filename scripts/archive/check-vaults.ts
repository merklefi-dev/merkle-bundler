import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const provider = connection.ethers.provider;

  const POOLS = [
    { pair: "WETH/USDC", addr: "0x91CaC4cbDacCDf6C7aB8D4836eea463e23331f43" },
    { pair: "NVDAx/USDC", addr: "0xE1D5258194Def16982162E290135dcccB73dE5b3" },
  ];

  const poolAbi = [
    "function liquidity() view returns (uint128)",
    "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)",
    "function fee() view returns (uint24)",
  ];

  for (const p of POOLS) {
    const pool = new ethers.Contract(p.addr, poolAbi, provider);
    const liq = await pool.liquidity();
    const slot0 = await pool.slot0();
    const fee = await pool.fee();
    console.log("\n=== " + p.pair + " ===");
    console.log("Pool:", p.addr);
    console.log("Fee:", fee.toString(), "(3000 = 0.3%)");
    console.log("Liquidity:", liq.toString());
    console.log("Tick:", slot0[1].toString());
    console.log("Unlocked:", slot0[6]);
  }
  console.log("\nThis will be TVL + APY in Vault Finder");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

