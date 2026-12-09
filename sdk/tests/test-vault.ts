import { ethers } from "ethers";
import { findVaultRoutes } from "../src/vault";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  for (const pair of ["NVDAx/USDC", "SPYx/USDC", "WETH/USDC"]) {
    console.log(`\n=== ${pair} ===`);
    const res = await findVaultRoutes(provider, pair);
    console.log(`Routes: ${res.routes.length}`);
    for (const r of res.routes) {
      if (r.pool !== "0x0000000000000000000000000000000000000000") {
        console.log(`${r.dex} fee=${r.feeTier} pool=${r.pool} tvl=${r.tvl}`);
      }
    }
    console.log(`BEST: ${res.bestRoute ? `${res.bestRoute.dex} fee=${res.bestRoute.feeTier} pool=${res.bestRoute.pool}` : "none"}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});