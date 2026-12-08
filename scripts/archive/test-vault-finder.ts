import { findVaultRoutes } from "../sdk/vault";

async function main() {
  const result = findVaultRoutes("NVDAx/USDC");
  console.log("Pair:", result.pair);
  console.log("Total routes:", result.routes.length);
  console.log("Best route:", result.bestRoute);
  for (const r of result.routes.slice(0, 5)) {
    console.log(`- ${r.dex} fee=${r.feeTier} pool=${r.pool} tvl=${r.tvl}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

