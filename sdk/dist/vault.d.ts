import { ethers } from "ethers";
export type VaultRoute = {
    pair: string;
    tokenA: string;
    tokenB: string;
    tokenAAddress: string;
    tokenBAddress: string;
    dex: string;
    adapter: string;
    feeTier: number;
    pool: string;
    tvl: string;
    apy: string;
};
export type VaultSearchResult = {
    pair: string;
    routes: VaultRoute[];
    bestRoute: VaultRoute | null;
};
export declare const TOKEN_ADDRESSES: Record<string, string>;
export declare const VAULT_POOLS: Record<string, string>;
export declare function getVaultPairs(): {
    pair: string;
    tokenA: string;
    tokenB: string;
}[];
export declare function getDexAdapters(): {
    dex: string;
    adapter: string;
    type: string;
}[];
export declare function getTokenAddress(symbol: string): string;
export declare function getVaultPool(pair: string): string;
export declare function setTokenAddress(symbol: string, address: string): void;
export declare function buildVaultRoutesForPair(provider: ethers.Provider, pair: string): Promise<VaultRoute[]>;
export declare function findVaultRoutes(provider: ethers.Provider, pair: string): Promise<VaultSearchResult>;
export declare function findAllVaultRoutes(provider: ethers.Provider): Promise<VaultSearchResult[]>;
export interface EarnVault {
    name: string;
    symbol: string;
    vault: string;
    asset: string;
    assetSymbol: string;
    curator: string;
    totalAssets: bigint;
    sharePrice: bigint;
    maxDeposit: bigint;
}
export declare function findEarnVaults(chainId: number, assetSymbol?: string, provider?: ethers.Provider): Promise<EarnVault[]>;
