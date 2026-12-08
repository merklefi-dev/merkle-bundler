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
  NVDAx: "0x0F19989b827Bc031e68ac5D06642BfB118800EFA",
  SPYx: "0xCc53FAeD0c419a0a67FFA45a5908Dee43a689313",
  TSLAx: "0x0fFd5526C3eE0c2346fB5A1Ba61b8DB8165Bc7Ea",
  USDC: "0xe323ABa063199b4F7fa29c981De1e37557ac634F",
  WETH: "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a",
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
  { dex: "UniswapV3", adapter: "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23", type: "V3" },
  { dex: "CamelotV3", adapter: "0xc067521A7C60f9379475959FB20E4c7b55FA2F06", type: "V3" },
  { dex: "CamelotV2", adapter: "0xBe65710Afb2461A63A45749a78b4623F1d0B1918", type: "V2" },
  { dex: "PancakeV3", adapter: "0xAbcC685Ef8DfadAF296120df56f680C6c6a39062", type: "V3" },
  { dex: "SushiV3", adapter: "0x16672cAA148BAf917c8ccF2A403A18049CF87193", type: "V3" },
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

export function buildVaultRoutesForPair(pair: string): VaultRoute[] {
  const found = VAULT_PAIRS.find((p) => p.pair === pair);
  if (!found) return [];
  const tokenAAddress = getTokenAddress(found.tokenA);
  const tokenBAddress = getTokenAddress(found.tokenB);
  const routes: VaultRoute[] = [];
  for (const dex of DEX_ADAPTERS) {
    if (dex.type === "V3") {
      for (const fee of FEE_TIERS) {
        const isRealPool = dex.dex === "UniswapV3" && fee === 3000 && getVaultPool(pair) !== "0x0000000000000000000000000000000000000000";
        routes.push({
          pair,
          tokenA: found.tokenA,
          tokenB: found.tokenB,
          tokenAAddress,
          tokenBAddress,
          dex: dex.dex,
          adapter: dex.adapter,
          feeTier: fee,
          pool: isRealPool ? getVaultPool(pair) : "0x0000000000000000000000000000000000000000",
          tvl: isRealPool ? (pair === "WETH/USDC" ? "1500" : pair === "NVDAx/USDC" ? "3000" : "0") : "0",
          apy: "0",
        });
      }
    } else {
      routes.push({
        pair,
        tokenA: found.tokenA,
        tokenB: found.tokenB,
        tokenAAddress,
        tokenBAddress,
        dex: dex.dex,
        adapter: dex.adapter,
        feeTier: 0,
        pool: "0x0000000000000000000000000000000000000000",
        tvl: "0",
        apy: "0",
      });
    }
  }
  return routes;
}

export function findVaultRoutes(pair: string): VaultSearchResult {
  const routes = buildVaultRoutesForPair(pair);
  const valid = routes.filter((r) => r.tokenAAddress !== "0x0000000000000000000000000000000000000000" && r.tokenBAddress !== "0x0000000000000000000000000000000000000000");
  const withPool = valid.filter((r) => r.pool !== "0x0000000000000000000000000000000000000000");
  return {
    pair,
    routes: valid,
    bestRoute: withPool.length > 0 ? withPool[0] : null,
  };
}

export function findAllVaultRoutes(): VaultSearchResult[] {
  return VAULT_PAIRS.map((p) => findVaultRoutes(p.pair));
}