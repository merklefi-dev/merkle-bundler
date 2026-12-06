import { ethers } from "ethers";

const UNI_QUOTER = "0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B";
const CAMELOT_V3_QUOTER = "0xe49ef2F48539EA7498605CC1B3a242042cb5FC83";
const PANCAKE_QUOTER = "0xB0481e1cF4B89e5A3B4D8aD2A3F3a1b2c3d4e5f6";
const SUSHI_QUOTER = "0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B";
const CAMELOT_V2_ROUTER = "0xCDe540d7eAFE3678e6fFa8A83cD7A2e1C0d25e1b0";

export const ADAPTERS = {
  UniswapV3: "0x3958e50358beb67E88A305Cb83f8482d65608767",
  CamelotV3: "0xc067521A7C60f9379475959FB20E4c7b55FA2F06",
  CamelotV2: "0xBe65710Afb2461A63A45749a78b4623F1d0B1918",
  PancakeV3: "0xAbcC685Ef8DfadAF296120df56f680C6c6a39062",
  SushiV3: "0x16672cAA148BAf917c8ccF2A403A18049CF87193",
};

async function rawCall(provider: any, to: string, data: string) {
  return await provider.call({ to, data });
}

export async function findRoute(provider: any, tokenIn: string, tokenOut: string, amountIn: bigint) {
  const uniIface = new ethers.Interface([
    "function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96)) external returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)"
  ]);
  const camelotIface = new ethers.Interface([
    "function quoteExactInputSingle(address tokenIn, address tokenOut, uint256 amountIn, uint160 limitSqrtPrice) external returns (uint256 amountOut, uint16 fee)"
  ]);
  const v2Iface = new ethers.Interface([
    "function getAmountsOut(uint256 amountIn, address[] memory path) external view returns (uint256[] memory amounts)"
  ]);

  const results: { dex: string; adapter: string; amountOut: bigint; fee: number }[] = [];

  try {
    const data = uniIface.encodeFunctionData("quoteExactInputSingle", [{ tokenIn, tokenOut, amountIn, fee: 10000, sqrtPriceLimitX96: 0 }]);
    const raw = await rawCall(provider, UNI_QUOTER, data);
    const out = uniIface.decodeFunctionResult("quoteExactInputSingle", raw)[0];
    results.push({ dex: "UniswapV3", adapter: ADAPTERS.UniswapV3, amountOut: out, fee: 10000 });
  } catch {}

  try {
    const data = camelotIface.encodeFunctionData("quoteExactInputSingle", [tokenIn, tokenOut, amountIn, 0]);
    const raw = await rawCall(provider, CAMELOT_V3_QUOTER, data);
    const out = camelotIface.decodeFunctionResult("quoteExactInputSingle", raw)[0];
    results.push({ dex: "CamelotV3", adapter: ADAPTERS.CamelotV3, amountOut: out, fee: 100 });
  } catch {}

  try {
    const data = uniIface.encodeFunctionData("quoteExactInputSingle", [{ tokenIn, tokenOut, amountIn, fee: 10000, sqrtPriceLimitX96: 0 }]);
    const raw = await rawCall(provider, PANCAKE_QUOTER, data);
    const out = uniIface.decodeFunctionResult("quoteExactInputSingle", raw)[0];
    results.push({ dex: "PancakeV3", adapter: ADAPTERS.PancakeV3, amountOut: out, fee: 10000 });
  } catch {}

  try {
    const data = uniIface.encodeFunctionData("quoteExactInputSingle", [{ tokenIn, tokenOut, amountIn, fee: 3000, sqrtPriceLimitX96: 0 }]);
    const raw = await rawCall(provider, SUSHI_QUOTER, data);
    const out = uniIface.decodeFunctionResult("quoteExactInputSingle", raw)[0];
    results.push({ dex: "SushiV3", adapter: ADAPTERS.SushiV3, amountOut: out, fee: 3000 });
  } catch {}

  try {
    const data = v2Iface.encodeFunctionData("getAmountsOut", [amountIn, [tokenIn, tokenOut]]);
    const raw = await rawCall(provider, CAMELOT_V2_ROUTER, data);
    const amounts = v2Iface.decodeFunctionResult("getAmountsOut", raw)[0];
    const out = amounts[1];
    results.push({ dex: "CamelotV2", adapter: ADAPTERS.CamelotV2, amountOut: out, fee: 3000 });
  } catch {}

  if (results.length === 0) {
    return { dex: "UniswapV3", adapter: ADAPTERS.UniswapV3, amountOut: 0n, fee: 10000 };
  }

  results.sort((a, b) => (a.amountOut > b.amountOut ? -1 : 1));
  console.log("Find Route 5 DEX:", results.map(r => `${r.dex}: ${ethers.formatEther(r.amountOut)}`).join(" | "));
  return results[0];
}
