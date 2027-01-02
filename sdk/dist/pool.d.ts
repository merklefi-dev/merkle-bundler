import { ethers } from "ethers";
export type DexName = "UniswapV3" | "CamelotV3" | "PancakeV3" | "SushiV3" | "CamelotV2";
export interface PoolCandidate {
    dex: DexName;
    pool: string;
    fee: number;
    liquidity: bigint;
    token0: string;
    token1: string;
}
export interface BestPool extends PoolCandidate {
    sqrtPriceX96: bigint;
}
export interface DexConfig {
    name: DexName;
    adapter: string;
    isV2: boolean;
}
export declare const DEXES: DexConfig[];
export declare const FEE_TIERS: number[];
export declare function findAllPools(provider: ethers.Provider, tokenA: string, tokenB: string): Promise<PoolCandidate[]>;
export declare function findBestPool(provider: ethers.Provider, tokenA: string, tokenB: string): Promise<BestPool | null>;
export declare function findBestRoute(provider: ethers.Provider, tokenIn: string, tokenOut: string): Promise<BestPool | null>;
