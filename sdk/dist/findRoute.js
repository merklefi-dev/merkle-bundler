"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findRoute = findRoute;
const ethers_1 = require("ethers");
const constants_js_1 = require("./constants.js");
const quoteHelper_js_1 = require("./quoteHelper.js");
const ADAPTER_ABI = [
    "function getQuote(address tokenIn, address tokenOut, uint256 amountIn) view returns (uint256)",
    "function getQuotePool(address pool, address tokenIn, address tokenOut, uint256 amountIn) view returns (uint256)",
];
const FLUID_FACTORY_ABI = [
    "function totalDexes() view returns (uint256)",
    "function getDexAddress(uint256 dexId) view returns (address)",
];
const FLUID_DEX_ABI = [
    "function constantsView() view returns (tuple(uint256 dexId, address liquidity, address factory, tuple(address implementation, address userModule, address adminModule, address secondaryImplementation, address viewsImplementation) implementations, address deployerContract, address token0, address token1, bytes32 supplyToken0Slot, bytes32 borrowToken0Slot, bytes32 supplyToken1Slot, bytes32 borrowToken1Slot, bytes32 exchangePriceToken0Slot, bytes32 exchangePriceToken1Slot, uint256 oracleMapping))",
];
const CURVE_REGISTRY_ABI = [
    "function find_pool_for_coins(address coin0, address coin1, uint256 i) view returns (address)",
];
const POOL_DEXES = ["Fluid", "Curve"];
async function discoverFluidPools(provider, factory, tokenIn, tokenOut) {
    const f = new ethers_1.ethers.Contract(factory, FLUID_FACTORY_ABI, provider);
    const total = Number(await f.totalDexes());
    const pools = [];
    await Promise.all(Array.from({ length: total }, (_, i) => i + 1).map(async (id) => {
        try {
            const pool = await f.getDexAddress(id);
            if (!pool || pool === constants_js_1.ZERO_ADDRESS)
                return;
            const c = await new ethers_1.ethers.Contract(pool, FLUID_DEX_ABI, provider).constantsView();
            const pair = [c.token0.toLowerCase(), c.token1.toLowerCase()];
            if (pair.includes(tokenIn.toLowerCase()) && pair.includes(tokenOut.toLowerCase()))
                pools.push(pool);
        }
        catch { }
    }));
    return pools;
}
async function discoverCurvePools(provider, registry, tokenIn, tokenOut) {
    const r = new ethers_1.ethers.Contract(registry, CURVE_REGISTRY_ABI, provider);
    const pools = [];
    for (let i = 0; i < 10; i++) {
        try {
            const pool = await r.find_pool_for_coins(tokenIn, tokenOut, i);
            if (!pool || pool === constants_js_1.ZERO_ADDRESS)
                break;
            pools.push(pool);
        }
        catch {
            break;
        }
    }
    return pools;
}
async function findRoute(p) {
    const chainId = p.chainId ?? 421614;
    const provider = p.provider ?? new ethers_1.ethers.JsonRpcProvider(constants_js_1.RPC_BY_CHAIN[chainId]);
    const adapters = constants_js_1.ADAPTERS_BY_CHAIN[chainId] ?? {};
    const infra = constants_js_1.DEX_INFRA_BY_CHAIN[chainId] ?? {};
    const results = [];
    const tasks = [];
    for (const [dex, adapter] of Object.entries(adapters)) {
        if (!adapter || adapter === constants_js_1.ZERO_ADDRESS)
            continue;
        const contract = new ethers_1.ethers.Contract(adapter, ADAPTER_ABI, provider);
        if (POOL_DEXES.includes(dex)) {
            tasks.push((async () => {
                let pools = p.pools?.[dex];
                if (!pools) {
                    try {
                        pools = dex === "Fluid" && infra.fluidFactory
                            ? await discoverFluidPools(provider, infra.fluidFactory, p.tokenIn, p.tokenOut)
                            : dex === "Curve" && infra.curveMetaRegistry
                                ? await discoverCurvePools(provider, infra.curveMetaRegistry, p.tokenIn, p.tokenOut)
                                : [];
                    }
                    catch {
                        pools = [];
                    }
                }
                await Promise.all(pools.map(async (pool) => {
                    try {
                        const out = await contract.getQuotePool.staticCall(pool, p.tokenIn, p.tokenOut, p.amountIn);
                        const amountOut = BigInt(out.toString());
                        if (amountOut <= 0n)
                            return;
                        const data = ethers_1.ethers.AbiCoder.defaultAbiCoder().encode(["address"], [pool]);
                        results.push({ adapter, dex, tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountIn: p.amountIn, amountOut, fee: 0, pool, data });
                    }
                    catch { }
                }));
            })());
            continue;
        }
        tasks.push((async () => {
            try {
                const out = await contract.getQuote(p.tokenIn, p.tokenOut, p.amountIn);
                const amountOut = BigInt(out.toString());
                if (amountOut <= 0n)
                    return;
                results.push({ adapter, dex, tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountIn: p.amountIn, amountOut, fee: 0, data: "0x" });
            }
            catch { }
        })());
    }
    await Promise.all(tasks);
    try {
        const poolQuotes = await (0, quoteHelper_js_1.quoteAllPools)(provider, chainId, p.tokenIn, p.tokenOut, p.amountIn);
        for (const q of poolQuotes) {
            const adapter = adapters[q.dex] ?? constants_js_1.ZERO_ADDRESS;
            const data = ethers_1.ethers.AbiCoder.defaultAbiCoder().encode(["address"], [q.pool]);
            results.push({ adapter, dex: q.dex, tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountIn: p.amountIn, amountOut: q.amountOut, fee: 0, pool: q.pool, data, quoteOnly: adapter === constants_js_1.ZERO_ADDRESS });
        }
    }
    catch { }
    results.sort((x, y) => ((y.amountOut ?? 0n) > (x.amountOut ?? 0n) ? 1 : -1));
    return results[0] ?? null;
}
