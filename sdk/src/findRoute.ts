import { ADAPTERS } from "./constants.js";
import type { RouteResult } from "./types.js";

export interface FindRouteParams {
  tokenIn: string;
  tokenOut: string;
  amountIn: bigint;
}

export async function findRoute(p: FindRouteParams): Promise<RouteResult | null> {
  const candidates: RouteResult[] = [
    {
      adapter: ADAPTERS.UniswapV3,
      dex: "UniswapV3",
      tokenIn: p.tokenIn,
      tokenOut: p.tokenOut,
      amountIn: p.amountIn,
      amountOut: 0n,
      fee: 3000
    }
  ];

  let best: RouteResult | null = null;
  for (const c of candidates) {
    const amountOut = c.amountOut ?? 0n;
    const bestOut = best?.amountOut ?? 0n;
    if (!best || amountOut > bestOut) {
      best = c;
    }
  }
  return best;
}