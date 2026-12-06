import { findRoute } from "./findRoute";

export async function getQuote(
  provider: any,
  tokenIn: string,
  tokenOut: string,
  amountIn: bigint
) {
  const route = await findRoute(provider, tokenIn, tokenOut, amountIn);
  return {
    dex: route.dex,
    adapter: route.adapter,
    amountIn,
    amountOut: route.amountOut,
    fee: route.fee,
  };
}
