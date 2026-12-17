import { ethers } from "ethers";
import { ADAPTERS, UNI_QUOTER, CAMELOT_V3_QUOTER, CAMELOT_V2_ROUTER } from "./constants.js";
import type { RouteResult } from "./types.js";

export interface FindRouteParams {
  tokenIn: string;
  tokenOut: string;
  amountIn: bigint;
  provider?: ethers.Provider;
}

const QUOTER_V2_ABI = [
  "function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96) params) view returns (uint256 amountOut,uint160 sqrtPriceX96After,uint32 initializedTicksCrossed,uint256 gasEstimate)",
];
const CAMELOT_V2_ROUTER_ABI = [
  "function getAmountsOut(uint256 amountIn, address[] memory path) view returns (uint256[] memory amounts)",
];
const FEE_TIERS = [100, 500, 3000, 10000];
const DEFAULT_RPC = "https://sepolia-rollup.arbitrum.io/rpc";

async function quoteDex(provider: ethers.Provider, dex: string, tokenIn: string, tokenOut: string, amountIn: bigint, fee: number): Promise<bigint> {
  if (dex === "CamelotV2") {
    const router = new ethers.Contract(CAMELOT_V2_ROUTER, CAMELOT_V2_ROUTER_ABI, provider);
    const amounts: bigint[] = await router.getAmountsOut(amountIn, [tokenIn, tokenOut]);
    return BigInt(amounts[amounts.length - 1].toString());
  }
  const quoterAddr = dex === "CamelotV3" ? CAMELOT_V3_QUOTER : UNI_QUOTER;
  const quoter = new ethers.Contract(quoterAddr, QUOTER_V2_ABI, provider);
  const out: any = await quoter.quoteExactInputSingle.staticCall({ tokenIn, tokenOut, amountIn, fee, sqrtPriceLimitX96: 0 });
  const amountOut = Array.isArray(out) ? out[0] : out.amountOut;
  return BigInt(amountOut.toString());
}

export async function findRoute(p: FindRouteParams): Promise<RouteResult | null> {
  const provider = p.provider ?? new ethers.JsonRpcProvider(DEFAULT_RPC);
  const results: RouteResult[] = [];
  const tasks: Promise<void>[] = [];
  const v3Dexes = ["UniswapV3", "CamelotV3", "PancakeV3", "SushiV3"] as const;
  for (const dex of v3Dexes) {
    for (const fee of FEE_TIERS) {
      tasks.push((async () => {
        try {
          const amountOut = await quoteDex(provider, dex, p.tokenIn, p.tokenOut, p.amountIn, fee);
          if (amountOut <= 0n) return;
          results.push({ adapter: ADAPTERS[dex], dex, tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountIn: p.amountIn, amountOut, fee });
        } catch { }
      })());
    }
  }
  tasks.push((async () => {
    try {
      const amountOut = await quoteDex(provider, "CamelotV2", p.tokenIn, p.tokenOut, p.amountIn, 0);
      if (amountOut <= 0n) return;
      results.push({ adapter: ADAPTERS.CamelotV2, dex: "CamelotV2", tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountIn: p.amountIn, amountOut, fee: 0 });
    } catch { }
  })());
  await Promise.all(tasks);
  results.sort((x, y) => ((y.amountOut ?? 0n) > (x.amountOut ?? 0n) ? 1 : -1));
  return results[0] ?? null;
}