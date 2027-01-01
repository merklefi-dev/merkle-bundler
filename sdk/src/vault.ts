import { ethers } from "ethers";
import { ADAPTERS, NVDAx, SPYx, TSLAx, USDC, WETH, VAULTS_BY_CHAIN, RPC_BY_CHAIN } from "./constants.js";
import { findAllPools } from "./pool.js";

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

export const TOKEN_ADDRESSES: Record<string, string> = {
  NVDAx,
  SPYx,
  TSLAx,
  USDC,
  WETH,
};

export const VAULT_POOLS: Record<string, string> = {
  "WETH/USDC": "0x91CaC4cbDacCDf6C7aB8D4836eea463e23331f43",
  "NVDAx/USDC": "0xE1D5258194Def16982162E290135dcccB73dE5b3",
};

const VAULT_PAIRS = [
  { pair: "NVDAx/USDC", tokenA: "NVDAx", tokenB: "USDC" },
  { pair: "SPYx/USDC", tokenA: "SPYx", tokenB: "USDC" },
  { pair: "TSLAx/USDC", tokenA: "TSLAx", tokenB: "USDC" },
  { pair: "WETH/USDC", tokenA: "WETH", tokenB: "USDC" },
];

const DEX_ADAPTERS = [
  { dex: "UniswapV3", adapter: ADAPTERS.UniswapV3, type: "V3" },
  { dex: "CamelotV3", adapter: ADAPTERS.CamelotV3, type: "V3" },
  { dex: "CamelotV2", adapter: ADAPTERS.CamelotV2, type: "V2" },
  { dex: "PancakeV3", adapter: ADAPTERS.PancakeV3, type: "V3" },
  { dex: "SushiV3", adapter: ADAPTERS.SushiV3, type: "V3" },
];

const FEE_TIERS = [100, 500, 3000, 10000];

export function getVaultPairs() {
  return VAULT_PAIRS;
}

export function getDexAdapters() {
  return DEX_ADAPTERS;
}

export function getTokenAddress(symbol: string): string {
  return TOKEN_ADDRESSES[symbol] || "0x0000000000000000000000000000000000000000";
}

export function getVaultPool(pair: string): string {
  return VAULT_POOLS[pair] || "0x0000000000000000000000000000000000000000";
}

export function setTokenAddress(symbol: string, address: string) {
  TOKEN_ADDRESSES[symbol] = address;
}

export async function buildVaultRoutesForPair(
  provider: ethers.Provider,
  pair: string
): Promise<VaultRoute[]> {
  const found = VAULT_PAIRS.find((p) => p.pair === pair);
  if (!found) return [];
  const tokenAAddress = getTokenAddress(found.tokenA);
  const tokenBAddress = getTokenAddress(found.tokenB);
  const pools = await findAllPools(provider, tokenAAddress, tokenBAddress);
  const poolByKey = new Map(pools.map((p) => [`${p.dex}:${p.fee}`, p]));
  const routes: VaultRoute[] = [];
  for (const dex of DEX_ADAPTERS) {
    if (dex.type === "V3") {
      for (const fee of FEE_TIERS) {
        const real = poolByKey.get(`${dex.dex}:${fee}`);
        routes.push({
          pair,
          tokenA: found.tokenA,
          tokenB: found.tokenB,
          tokenAAddress,
          tokenBAddress,
          dex: dex.dex,
          adapter: dex.adapter,
          feeTier: fee,
          pool: real ? real.pool : "0x0000000000000000000000000000000000000000",
          tvl: real ? real.liquidity.toString() : "0",
          apy: "0",
        });
      }
    } else {
      const real = poolByKey.get(`${dex.dex}:3000`);
      routes.push({
        pair,
        tokenA: found.tokenA,
        tokenB: found.tokenB,
        tokenAAddress,
        tokenBAddress,
        dex: dex.dex,
        adapter: dex.adapter,
        feeTier: 0,
        pool: real ? real.pool : "0x0000000000000000000000000000000000000000",
        tvl: real ? real.liquidity.toString() : "0",
        apy: "0",
      });
    }
  }
  return routes;
}

export async function findVaultRoutes(
  provider: ethers.Provider,
  pair: string
): Promise<VaultSearchResult> {
  const routes = await buildVaultRoutesForPair(provider, pair);
  const valid = routes.filter((r) => r.tokenAAddress !== "0x0000000000000000000000000000000000000000" && r.tokenBAddress !== "0x0000000000000000000000000000000000000000");
  const withPool = valid.filter((r) => r.pool !== "0x0000000000000000000000000000000000000000");
  return {
    pair,
    routes: valid,
    bestRoute: withPool.length > 0 ? withPool[0] : null,
  };
}

export async function findAllVaultRoutes(
  provider: ethers.Provider
): Promise<VaultSearchResult[]> {
  const results: VaultSearchResult[] = [];
  for (const p of VAULT_PAIRS) {
    results.push(await findVaultRoutes(provider, p.pair));
  }
  return results;
}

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

const ERC4626_ABI = [
  "function totalAssets() view returns (uint256)",
  "function convertToAssets(uint256 shares) view returns (uint256)",
  "function maxDeposit(address receiver) view returns (uint256)",
];

export async function findEarnVaults(
  chainId: number,
  assetSymbol?: string,
  provider?: ethers.Provider
): Promise<EarnVault[]> {
  const rpc = provider ?? new ethers.JsonRpcProvider(RPC_BY_CHAIN[chainId]);
  const list = (VAULTS_BY_CHAIN[chainId] ?? []).filter(
    (v) => !assetSymbol || v.assetSymbol === assetSymbol
  );
  const out: EarnVault[] = [];
  await Promise.all(list.map(async (v) => {
    try {
      const c = new ethers.Contract(v.vault, ERC4626_ABI, rpc);
      const [totalAssets, sharePrice, maxDeposit] = await Promise.all([
        c.totalAssets(),
        c.convertToAssets(10n ** 18n),
        c.maxDeposit("0x0000000000000000000000000000000000000001"),
      ]);
      out.push({ ...v, totalAssets, sharePrice, maxDeposit });
    } catch { }
  }));
  out.sort((a, b) => (b.totalAssets > a.totalAssets ? 1 : -1));
  return out;
}
