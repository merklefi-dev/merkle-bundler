import { ethers } from "ethers";
import { ADAPTERS_BY_CHAIN, DEX_INFRA_BY_CHAIN, RPC_BY_CHAIN, ZERO_ADDRESS } from "./constants.js";
import type { RouteResult } from "./types.js";
import { quoteAllPools } from "./quoteHelper.js";

export interface FindRouteParams {
  tokenIn: string;
  tokenOut: string;
  amountIn: bigint;
  chainId?: number;
  provider?: ethers.Provider;
  pools?: Partial<Record<"Fluid" | "Curve", string[]>>;
}

const ADAPTER_ABI = [
  "function getQuote(address tokenIn, address tokenOut, uint256 amountIn) view returns (uint256)",
  "function getQuotePool(address pool, address tokenIn, address tokenOut, uint256 amountIn) view returns (uint256)",
];
const FLUID_FACTORY_ABI = [
  "function totalDexes() view returns (uint256)",
  "function getDexAddress(uint256 dexId) view returns (address)",
];
const FLUID_DEX_ABI = [
  "function constantsView() view returns (tuple(uint256 dexId, address liquidity, address factory, tuple(address implementation, address userModule, address adminModule, address secondaryImplementation, address viewsImplementation) implementations, address deployerContract, address token0, address token1, bytes32 supplyToken0Slot, bytes32 borrowToken0Slot, bytes32 supplyToken1Slot, bytes32 borrowToken1Slot, bytes32 exchangePriceToken0Slot, bytes32 exchangePriceToken1Slot, uint256 oracleMapping))",
];
const CURVE_REGISTRY_ABI = [
  "function find_pool_for_coins(address coin0, address coin1, uint256 i) view returns (address)",
];
const POOL_DEXES = ["Fluid", "Curve"] as const;

async function discoverFluidPools(provider: ethers.Provider, factory: string, tokenIn: string, tokenOut: string): Promise<string[]> {
  const f = new ethers.Contract(factory, FLUID_FACTORY_ABI, provider);
  const total = Number(await f.totalDexes());
  const pools: string[] = [];
  await Promise.all(Array.from({ length: total }, (_, i) => i + 1).map(async (id) => {
    try {
      const pool: string = await f.getDexAddress(id);
      if (!pool || pool === ZERO_ADDRESS) return;
      const c = await new ethers.Contract(pool, FLUID_DEX_ABI, provider).constantsView();
      const pair = [c.token0.toLowerCase(), c.token1.toLowerCase()];
      if (pair.includes(tokenIn.toLowerCase()) && pair.includes(tokenOut.toLowerCase())) pools.push(pool);
    } catch { }
  }));
  return pools;
}

async function discoverCurvePools(provider: ethers.Provider, registry: string, tokenIn: string, tokenOut: string): Promise<string[]> {
  const r = new ethers.Contract(registry, CURVE_REGISTRY_ABI, provider);
  const pools: string[] = [];
  for (let i = 0; i < 10; i++) {
    try {
      const pool: string = await r.find_pool_for_coins(tokenIn, tokenOut, i);
      if (!pool || pool === ZERO_ADDRESS) break;
      pools.push(pool);
    } catch { break; }
  }
  return pools;
}

export async function findRoute(p: FindRouteParams): Promise<RouteResult | null> {
  const chainId = p.chainId ?? 421614;
  const provider = p.provider ?? new ethers.JsonRpcProvider(RPC_BY_CHAIN[chainId]);
  const adapters = ADAPTERS_BY_CHAIN[chainId] ?? {};
  const infra = DEX_INFRA_BY_CHAIN[chainId] ?? {};
  const results: RouteResult[] = [];
  const tasks: Promise<void>[] = [];
  for (const [dex, adapter] of Object.entries(adapters)) {
    if (!adapter || adapter === ZERO_ADDRESS) continue;
    const contract = new ethers.Contract(adapter, ADAPTER_ABI, provider);
    if ((POOL_DEXES as readonly string[]).includes(dex)) {
      tasks.push((async () => {
        let pools = p.pools?.[dex as "Fluid" | "Curve"];
        if (!pools) {
          try {
            pools = dex === "Fluid" && infra.fluidFactory
              ? await discoverFluidPools(provider, infra.fluidFactory, p.tokenIn, p.tokenOut)
              : dex === "Curve" && infra.curveMetaRegistry
                ? await discoverCurvePools(provider, infra.curveMetaRegistry, p.tokenIn, p.tokenOut)
                : [];
          } catch { pools = []; }
        }
        await Promise.all(pools.map(async (pool) => {
          try {
            const out = await contract.getQuotePool.staticCall(pool, p.tokenIn, p.tokenOut, p.amountIn);
            const amountOut = BigInt(out.toString());
            if (amountOut <= 0n) return;
            const data = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [pool]);
            results.push({ adapter, dex, tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountIn: p.amountIn, amountOut, fee: 0, pool, data });
          } catch { }
        }));
      })());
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
  try {
    const poolQuotes = await quoteAllPools(provider, chainId, p.tokenIn, p.tokenOut, p.amountIn);
    for (const q of poolQuotes) {
      const adapter = (adapters as Record<string, string>)[q.dex] ?? ZERO_ADDRESS;
      const data = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [q.pool]);
      results.push({ adapter, dex: q.dex, tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountIn: p.amountIn, amountOut: q.amountOut, fee: 0, pool: q.pool, data, quoteOnly: adapter === ZERO_ADDRESS });
    }
  } catch { }
  results.sort((x, y) => ((y.amountOut ?? 0n) > (x.amountOut ?? 0n) ? 1 : -1));
  return results[0] ?? null;
}
