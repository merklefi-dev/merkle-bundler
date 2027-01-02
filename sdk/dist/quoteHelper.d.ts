import { ethers } from "ethers";
export declare function quotePool(provider: ethers.Provider, pool: string, tokenIn: string, amountIn: bigint): Promise<bigint>;
export interface PoolQuote {
    dex: string;
    pool: string;
    amountOut: bigint;
}
export declare function quoteAllPools(provider: ethers.Provider, chainId: number, tokenIn: string, tokenOut: string, amountIn: bigint): Promise<PoolQuote[]>;
