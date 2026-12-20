import { ethers } from "ethers";
import { UNI_QUOTER } from "./constants.js";

const QUOTER_V2_ABI = [
  "function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96) params) external returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)",
];

export async function getQuote(
  provider: ethers.Provider,
  tokenIn: string,
  tokenOut: string,
  amountIn: bigint,
  fee: number = 3000
): Promise<bigint> {
  try {
    const quoter = new ethers.Contract(UNI_QUOTER, QUOTER_V2_ABI, provider);
    const result = await quoter.quoteExactInputSingle.staticCall({
      tokenIn,
      tokenOut,
      amountIn,
      fee,
      sqrtPriceLimitX96: 0,
    });
    const amountOut: bigint = result[0];
    return amountOut;
  } catch {
    return 0n;
  }
}