"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VAULT_POOLS = exports.TOKEN_ADDRESSES = void 0;
exports.getVaultPairs = getVaultPairs;
exports.getDexAdapters = getDexAdapters;
exports.getTokenAddress = getTokenAddress;
exports.getVaultPool = getVaultPool;
exports.setTokenAddress = setTokenAddress;
exports.buildVaultRoutesForPair = buildVaultRoutesForPair;
exports.findVaultRoutes = findVaultRoutes;
exports.findAllVaultRoutes = findAllVaultRoutes;
exports.findEarnVaults = findEarnVaults;
const ethers_1 = require("ethers");
const constants_js_1 = require("./constants.js");
const pool_js_1 = require("./pool.js");
exports.TOKEN_ADDRESSES = {
    NVDAx: constants_js_1.NVDAx,
    SPYx: constants_js_1.SPYx,
    TSLAx: constants_js_1.TSLAx,
    USDC: constants_js_1.USDC,
    WETH: constants_js_1.WETH,
};
exports.VAULT_POOLS = {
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
    { dex: "UniswapV3", adapter: constants_js_1.ADAPTERS.UniswapV3, type: "V3" },
    { dex: "CamelotV3", adapter: constants_js_1.ADAPTERS.CamelotV3, type: "V3" },
    { dex: "CamelotV2", adapter: constants_js_1.ADAPTERS.CamelotV2, type: "V2" },
    { dex: "PancakeV3", adapter: constants_js_1.ADAPTERS.PancakeV3, type: "V3" },
    { dex: "SushiV3", adapter: constants_js_1.ADAPTERS.SushiV3, type: "V3" },
];
const FEE_TIERS = [100, 500, 3000, 10000];
function getVaultPairs() {
    return VAULT_PAIRS;
}
function getDexAdapters() {
    return DEX_ADAPTERS;
}
function getTokenAddress(symbol) {
    return exports.TOKEN_ADDRESSES[symbol] || "0x0000000000000000000000000000000000000000";
}
function getVaultPool(pair) {
    return exports.VAULT_POOLS[pair] || "0x0000000000000000000000000000000000000000";
}
function setTokenAddress(symbol, address) {
    exports.TOKEN_ADDRESSES[symbol] = address;
}
async function buildVaultRoutesForPair(provider, pair) {
    const found = VAULT_PAIRS.find((p) => p.pair === pair);
    if (!found)
        return [];
    const tokenAAddress = getTokenAddress(found.tokenA);
    const tokenBAddress = getTokenAddress(found.tokenB);
    const pools = await (0, pool_js_1.findAllPools)(provider, tokenAAddress, tokenBAddress);
    const poolByKey = new Map(pools.map((p) => [`${p.dex}:${p.fee}`, p]));
    const routes = [];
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
        }
        else {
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
async function findVaultRoutes(provider, pair) {
    const routes = await buildVaultRoutesForPair(provider, pair);
    const valid = routes.filter((r) => r.tokenAAddress !== "0x0000000000000000000000000000000000000000" && r.tokenBAddress !== "0x0000000000000000000000000000000000000000");
    const withPool = valid.filter((r) => r.pool !== "0x0000000000000000000000000000000000000000");
    return {
        pair,
        routes: valid,
        bestRoute: withPool.length > 0 ? withPool[0] : null,
    };
}
async function findAllVaultRoutes(provider) {
    const results = [];
    for (const p of VAULT_PAIRS) {
        results.push(await findVaultRoutes(provider, p.pair));
    }
    return results;
}
const ERC4626_ABI = [
    "function totalAssets() view returns (uint256)",
    "function convertToAssets(uint256 shares) view returns (uint256)",
    "function maxDeposit(address receiver) view returns (uint256)",
];
async function findEarnVaults(chainId, assetSymbol, provider) {
    const rpc = provider ?? new ethers_1.ethers.JsonRpcProvider(constants_js_1.RPC_BY_CHAIN[chainId]);
    const list = (constants_js_1.VAULTS_BY_CHAIN[chainId] ?? []).filter((v) => !assetSymbol || v.assetSymbol === assetSymbol);
    const out = [];
    await Promise.all(list.map(async (v) => {
        try {
            const c = new ethers_1.ethers.Contract(v.vault, ERC4626_ABI, rpc);
            const [totalAssets, sharePrice, maxDeposit] = await Promise.all([
                c.totalAssets(),
                c.convertToAssets(10n ** 18n),
                c.maxDeposit("0x0000000000000000000000000000000000000001"),
            ]);
            out.push({ ...v, totalAssets, sharePrice, maxDeposit });
        }
        catch { }
    }));
    out.sort((a, b) => (b.totalAssets > a.totalAssets ? 1 : -1));
    return out;
}
