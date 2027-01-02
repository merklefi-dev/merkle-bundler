"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.quotePool = quotePool;
exports.quoteAllPools = quoteAllPools;
const ethers_1 = require("ethers");
const constants_js_1 = require("./constants.js");
const QUOTE_HELPER_CODE = "0x60806040526004361015610011575f80fd5b5f3560e01c806323a69e75146101bb5780632c8958f614610050578063343afba514610055578063fa461e33146100505763fa483e7214610050575f80fd5b6101bb565b346101b75760603660031901126101b7576004356001600160a01b038116908190036101b7576024359081151582036101b75760406100eb5f9284841461019d576401000276a45b8351630251596160e31b8152306004820152861515602482015260448035908201526001600160a01b03909116606482015260a060848201525f60a4820152938492839190829060c4820190565b03925af190815f915f9361016a575b506101485750505061010a6102af565b80516020810361013d57816020806101299361013995010191016102ee565b6040519081529081906020820190565b0390f35b50506101395f610129565b6101399215610160575061015b9061023a565b610129565b61015b915061023a565b90925061018f915060403d604011610196575b6101878183610272565b810190610299565b91846100fa565b503d61017d565b73fffd8963efd1fc6a506488495d951d5263988d2561009d565b5f80fd5b346101b75760603660031901126101b75760043560243560443567ffffffffffffffff81116101b757366023820112156101b75780600401359067ffffffffffffffff82116101b75736602483830101116101b75750505f82121561022b57506102249061023a565b5f5260205ffd5b610235915061023a565b610224565b600160ff1b811461024a575f0390565b634e487b7160e01b5f52601160045260245ffd5b634e487b7160e01b5f52604160045260245ffd5b90601f8019910116810190811067ffffffffffffffff82111761029457604052565b61025e565b91908260409103126101b7576020825192015190565b3d156102e9573d9067ffffffffffffffff821161029457604051916102de601f8201601f191660200184610272565b82523d5f602084013e565b606090565b908160209103126101b757519056fea2646970667358221220d77e531b823280b3b36aa017905f224d307d8b297f94d15d557b3cac9be5422464736f6c634300081c0033";
const DUMMY = "0x0000000000000000000000000000000000001234";
const HELPER_IFACE = new ethers_1.ethers.Interface(["function quote(address pool, bool zeroForOne, uint256 amountIn) returns (uint256)"]);
const POOL_IFACE = new ethers_1.ethers.Interface(["function token0() view returns (address)"]);
async function quotePool(provider, pool, tokenIn, amountIn) {
    try {
        const pc = new ethers_1.ethers.Contract(pool, POOL_IFACE, provider);
        const token0 = await pc.token0();
        const zeroForOne = token0.toLowerCase() === tokenIn.toLowerCase();
        const data = HELPER_IFACE.encodeFunctionData("quote", [pool, zeroForOne, amountIn]);
        const send = provider.send?.bind(provider);
        if (!send)
            return 0n;
        const res = await send("eth_call", [{ to: DUMMY, data }, "latest", { [DUMMY]: { code: QUOTE_HELPER_CODE } }]);
        if (!res || res === "0x")
            return 0n;
        return BigInt(res);
    }
    catch {
        return 0n;
    }
}
const FACTORY_KINDS = {
    UniswapV3: [{ key: "uniswapV3Factory", kind: "fee" }],
    PancakeV3: [{ key: "pancakeFactory", kind: "fee" }],
    SushiV3: [{ key: "sushiFactory", kind: "fee" }],
    CamelotV3: [{ key: "camelotV3Factory", kind: "algebra" }],
    Aero: [{ key: "aeroFactory", kind: "spacing" }],
    Up: [{ key: "upFactory", kind: "spacing" }],
    Ramses: [{ key: "ramsesFactory", kind: "spacing" }],
    Giga: [{ key: "gigaFactory", kind: "spacing" }],
    Alandale: [{ key: "alandaleFactory", kind: "algebra" }],
};
const FEES = [100, 500, 2500, 3000, 10000];
const SPACINGS = [1, 10, 50, 100, 200, 2000];
async function quoteAllPools(provider, chainId, tokenIn, tokenOut, amountIn) {
    const venues = constants_js_1.VENUES_BY_CHAIN[chainId] ?? {};
    const out = [];
    const tasks = [];
    for (const [dex, defs] of Object.entries(FACTORY_KINDS)) {
        for (const def of defs) {
            const factory = venues[def.key];
            if (!factory)
                continue;
            const abi = def.kind === "algebra"
                ? ["function poolByPair(address,address) view returns (address)"]
                : ["function getPool(address,address,uint24) view returns (address)", "function getPool(address,address,int24) view returns (address)"];
            const f = new ethers_1.ethers.Contract(factory, abi, provider);
            const params = def.kind === "fee" ? FEES : def.kind === "spacing" ? SPACINGS : [null];
            for (const param of params) {
                tasks.push(async () => {
                    try {
                        let pool = ethers_1.ethers.ZeroAddress;
                        if (param === null)
                            pool = await f.poolByPair(tokenIn, tokenOut);
                        else {
                            try {
                                pool = await f["getPool(address,address,uint24)"](tokenIn, tokenOut, param);
                            }
                            catch {
                                pool = await f["getPool(address,address,int24)"](tokenIn, tokenOut, param);
                            }
                        }
                        if (!pool || pool === constants_js_1.ZERO_ADDRESS)
                            return;
                        const amountOut = await quotePool(provider, pool, tokenIn, amountIn);
                        if (amountOut > 0n)
                            out.push({ dex, pool, amountOut });
                    }
                    catch { }
                });
            }
        }
    }
    for (let i = 0; i < tasks.length; i += 4)
        await Promise.all(tasks.slice(i, i + 4).map((t) => t()));
    return out.sort((a, b) => (b.amountOut > a.amountOut ? 1 : -1));
}
