import { ethers } from "ethers";
import { findAllPools, findBestPool } from "../src/pool";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
const NVDAx = "0x0F19989b827Bc031e68ac5D06642BfB118800EFA";
const SPYx = "0xCc53FAeD0c419a0a67FFA45a5908Dee43a689313";

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const pairs = [
    ["USDC", "NVDAx", USDC, NVDAx],
    ["USDC", "SPYx", USDC, SPYx],
  ] as const;
  for (const [nameA, nameB, tokenA, tokenB] of pairs) {
    console.log(`\n=== ${nameA}/${nameB} ===`);
    const all = await findAllPools(provider, tokenA, tokenB);
    console.log(`Found: ${all.length} pools`);
    for (const p of all) {
      console.log(`${p.dex} fee=${p.fee} pool=${p.pool} liq=${p.liquidity.toString()}`);
    }
    const best = await findBestPool(provider, tokenA, tokenB);
    if (best) {
      console.log(`BEST: ${best.dex} fee=${best.fee} pool=${best.pool}`);
    } else {
      console.log("BEST: none");
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});