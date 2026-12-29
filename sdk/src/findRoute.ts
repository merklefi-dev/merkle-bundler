import { ethers } from "ethers";
import { ADAPTERS } from "./constants.js";
import type { RouteResult } from "./types.js";

export interface FindRouteParams {
  tokenIn: string;
  tokenOut: string;
  amountIn: bigint;
  provider?: ethers.Provider;
  pools?: Partial<Record<"Fluid" | "Curve", string[]>>;
}

const ADAPTER_ABI = [
  "function getQuote(address tokenIn, address tokenOut, uint256 amountIn) view returns (uint256)",
  "function getQuotePool(address pool, address tokenIn, address tokenOut, uint256 amountIn) view returns (uint256)",
];
const DEFAULT_RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const ZERO = "0x0000000000000000000000000000000000000000";
const POOL_DEXES = ["Fluid", "Curve"] as const;

export async function findRoute(p: FindRouteParams): Promise<RouteResult | null> {
  const provider = p.provider ?? new ethers.JsonRpcProvider(DEFAULT_RPC);
  const results: RouteResult[] = [];
  const tasks: Promise<void>[] = [];
  for (const [dex, adapter] of Object.entries(ADAPTERS)) {
    if (!adapter || adapter === ZERO) continue;
    const contract = new ethers.Contract(adapter, ADAPTER_ABI, provider);
    if ((POOL_DEXES as readonly string[]).includes(dex)) {
      for (const pool of p.pools?.[dex as "Fluid" | "Curve"] ?? []) {
        tasks.push((async () => {
          try {
            const out = await contract.getQuotePool.staticCall(pool, p.tokenIn, p.tokenOut, p.amountIn);
            const amountOut = BigInt(out.toString());
            if (amountOut <= 0n) return;
            const data = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [pool]);
            results.push({ adapter, dex, tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountIn: p.amountIn, amountOut, fee: 0, pool, data });
          } catch { }
        })());
      }
      continue;
    }
    tasks.push((async () => {
      try {
        const out = await contract.getQuote(p.tokenIn, p.tokenOut, p.amountIn);
        const amountOut = BigInt(out.toString());
        if (amountOut <= 0n) return;
        results.push({ adapter, dex, tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountIn: p.amountIn, amountOut, fee: 0, data: "0x" });
      } catch { }
    })());
  }
  await Promise.all(tasks);
  results.sort((x, y) => ((y.amountOut ?? 0n) > (x.amountOut ?? 0n) ? 1 : -1));
  return results[0] ?? null;
}
