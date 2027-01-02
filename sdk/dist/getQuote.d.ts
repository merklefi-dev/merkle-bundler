import { ethers } from "ethers";
export declare function getQuote(provider: ethers.Provider, tokenIn: string, tokenOut: string, amountIn: bigint, fee?: number, chainId?: number): Promise<bigint>;
