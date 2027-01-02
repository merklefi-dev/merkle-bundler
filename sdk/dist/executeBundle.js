"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.executeBundle = executeBundle;
exports.executeBundleAtomic = executeBundleAtomic;
exports.executeBundleNonAtomic = executeBundleNonAtomic;
const ethers_1 = require("ethers");
const constants_js_1 = require("./constants.js");
const BUNDLER_ABI = [
    "function executeActions((uint8 actionType,address adapter,address tokenA,address tokenB,address to,uint256 amountA,uint256 amountB,uint256 deadline,bytes data)[] actions,bool atomic,address referrer,uint256 estimatedGasFee) payable",
    "function previewBundleCost(uint256 actionCount,uint256 estimatedGasFee,uint256 createTokenCount) view returns (uint256 tip,uint256 factoryFees,uint256 total)",
    "function baseTip() view returns (uint256)",
    "function createTokenFee() view returns (uint256)"
];
const ERC20_ABI = [
    "function allowance(address,address) view returns (uint256)",
    "function approve(address,uint256) returns (bool)"
];
function bigintSqrt(n) {
    if (n < 0n)
        throw new Error("sqrt of negative");
    if (n < 2n)
        return n;
    let x = n;
    let y = (x + 1n) / 2n;
    while (y < x) {
        x = y;
        y = (x + n / x) / 2n;
    }
    return x;
}
function sqrtPriceFromAmounts(tokenA, tokenB, amountA, amountB) {
    const aIsToken0 = tokenA.toLowerCase() < tokenB.toLowerCase();
    const amount0 = aIsToken0 ? amountA : amountB;
    const amount1 = aIsToken0 ? amountB : amountA;
    if (amount0 <= 0n || amount1 <= 0n)
        return 79228162514264337593543950336n;
    return bigintSqrt((amount1 << 192n) / amount0);
}
function normalizeActions(input, deadline) {
    const out = [];
    for (const a of input) {
        if (typeof a.actionType === "number") {
            const needsAdapter = [constants_js_1.ACTIONS.SWAP, constants_js_1.ACTIONS.ADD_LIQUIDITY, constants_js_1.ACTIONS.REMOVE_LIQUIDITY, constants_js_1.ACTIONS.CREATE_POOL].includes(a.actionType);
            out.push({
                actionType: a.actionType,
                adapter: a.adapter ?? (needsAdapter ? constants_js_1.ADAPTERS.UniswapV3 : ethers_1.ethers.ZeroAddress),
                tokenA: a.tokenA ?? ethers_1.ethers.ZeroAddress,
                tokenB: a.tokenB ?? ethers_1.ethers.ZeroAddress,
                to: a.to ?? ethers_1.ethers.ZeroAddress,
                amountA: a.amountA ?? 0n,
                amountB: a.amountB ?? 0n,
                deadline: a.deadline ?? deadline,
                data: a.data ?? "0x"
            });
            continue;
        }
        const type = String(a.type || a.kind || "").toUpperCase();
        if (type === "CREATE_TOKEN") {
            const supply = BigInt(a.initialSupply ?? a.supply ?? 0);
            const data = ethers_1.ethers.AbiCoder.defaultAbiCoder().encode(["string", "string", "uint256", "uint8", "bool", "string"], [a.name, a.symbol, supply, a.decimals ?? 18, a.mintable ?? false, a.logoURI ?? ""]);
            out.push({
                actionType: constants_js_1.ACTIONS.CREATE_TOKEN,
                adapter: ethers_1.ethers.ZeroAddress,
                tokenA: ethers_1.ethers.ZeroAddress,
                tokenB: ethers_1.ethers.ZeroAddress,
                to: a.to ?? a.recipient ?? ethers_1.ethers.ZeroAddress,
                amountA: constants_js_1.CREATE_TOKEN_FEE,
                amountB: 0n,
                deadline,
                data
            });
        }
        else if (type === "CREATE_POOL") {
            const fee = a.fee ?? 3000;
            const lp = input.find((x) => String(x.type || x.kind || "").toUpperCase() === "ADD_LIQUIDITY");
            const sqrtPriceX96 = a.sqrtPriceX96 !== undefined
                ? BigInt(a.sqrtPriceX96)
                : lp
                    ? sqrtPriceFromAmounts(a.tokenA, a.tokenB, BigInt(lp.amountA), BigInt(lp.amountB))
                    : 79228162514264337593543950336n;
            out.push({
                actionType: constants_js_1.ACTIONS.CREATE_POOL,
                adapter: a.adapter ?? constants_js_1.ADAPTERS.UniswapV3,
                tokenA: a.tokenA,
                tokenB: a.tokenB,
                to: ethers_1.ethers.ZeroAddress,
                amountA: 0n,
                amountB: 0n,
                deadline,
                data: ethers_1.ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [fee, sqrtPriceX96])
            });
        }
        else if (type === "ADD_LIQUIDITY") {
            const fee = a.fee ?? 3000;
            const spacing = fee === 100 ? 1 : fee === 500 ? 10 : fee === 3000 ? 60 : 200;
            const maxTick = Math.floor(887272 / spacing) * spacing;
            const amountA = BigInt(a.amountA);
            const amountB = BigInt(a.amountB);
            out.push({
                actionType: constants_js_1.ACTIONS.PULL,
                adapter: ethers_1.ethers.ZeroAddress,
                tokenA: a.tokenA,
                tokenB: ethers_1.ethers.ZeroAddress,
                to: ethers_1.ethers.ZeroAddress,
                amountA,
                amountB: 0n,
                deadline: 0,
                data: "0x"
            });
            out.push({
                actionType: constants_js_1.ACTIONS.PULL,
                adapter: ethers_1.ethers.ZeroAddress,
                tokenA: a.tokenB,
                tokenB: ethers_1.ethers.ZeroAddress,
                to: ethers_1.ethers.ZeroAddress,
                amountA: amountB,
                amountB: 0n,
                deadline: 0,
                data: "0x"
            });
            out.push({
                actionType: constants_js_1.ACTIONS.ADD_LIQUIDITY,
                adapter: a.adapter ?? constants_js_1.ADAPTERS.UniswapV3,
                tokenA: a.tokenA,
                tokenB: a.tokenB,
                to: a.to ?? ethers_1.ethers.ZeroAddress,
                amountA,
                amountB,
                deadline,
                data: ethers_1.ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [fee, -maxTick, maxTick])
            });
        }
        else if (type === "DEPOSIT_VAULT") {
            out.push({
                actionType: constants_js_1.ACTIONS.DEPOSIT_VAULT,
                adapter: ethers_1.ethers.ZeroAddress,
                tokenA: a.vault ?? a.tokenA,
                tokenB: a.asset ?? a.tokenB,
                to: a.to ?? ethers_1.ethers.ZeroAddress,
                amountA: BigInt(a.amount ?? a.amountA),
                amountB: 0n,
                deadline,
                data: "0x"
            });
        }
        else if (type === "WITHDRAW_VAULT") {
            out.push({
                actionType: constants_js_1.ACTIONS.WITHDRAW_VAULT,
                adapter: ethers_1.ethers.ZeroAddress,
                tokenA: a.vault ?? a.tokenA,
                tokenB: ethers_1.ethers.ZeroAddress,
                to: a.to ?? ethers_1.ethers.ZeroAddress,
                amountA: BigInt(a.shares ?? a.amount ?? a.amountA),
                amountB: 0n,
                deadline,
                data: "0x"
            });
        }
        else {
            throw new Error("Unsupported action descriptor: " + type);
        }
    }
    const explicit = new Map();
    for (const a of out) {
        if (a.actionType === constants_js_1.ACTIONS.PULL)
            explicit.set(a.tokenA.toLowerCase(), (explicit.get(a.tokenA.toLowerCase()) || 0n) + a.amountA);
    }
    const produced = new Set();
    const needed = new Map();
    const need = (token, amount) => {
        if (!token || token === ethers_1.ethers.ZeroAddress || amount <= 0n)
            return;
        if (produced.has(token.toLowerCase()))
            return;
        const key = token.toLowerCase();
        const cur = needed.get(key);
        needed.set(key, { token, amount: (cur ? cur.amount : 0n) + amount });
    };
    for (const a of out) {
        if (a.actionType === constants_js_1.ACTIONS.SEND || a.actionType === constants_js_1.ACTIONS.SWAP)
            need(a.tokenA, a.amountA);
        else if (a.actionType === constants_js_1.ACTIONS.ADD_LIQUIDITY) {
            need(a.tokenA, a.amountA);
            need(a.tokenB, a.amountB);
        }
        else if (a.actionType === constants_js_1.ACTIONS.DEPOSIT_VAULT)
            need(a.tokenB, a.amountA);
        else if (a.actionType === constants_js_1.ACTIONS.WITHDRAW_VAULT)
            need(a.tokenA, a.amountA);
        if (a.actionType === constants_js_1.ACTIONS.SWAP)
            produced.add(a.tokenB.toLowerCase());
    }
    const autoPulls = [];
    for (const { token, amount } of needed.values()) {
        const rest = amount - (explicit.get(token.toLowerCase()) || 0n);
        if (rest > 0n)
            autoPulls.push({ actionType: constants_js_1.ACTIONS.PULL, adapter: ethers_1.ethers.ZeroAddress, tokenA: token, tokenB: ethers_1.ethers.ZeroAddress, to: ethers_1.ethers.ZeroAddress, amountA: rest, amountB: 0n, deadline: 0, data: "0x" });
    }
    return [...autoPulls, ...out];
}
async function executeBundle(signerOrParams, actionsArg, optionsArg = {}) {
    const isParams = signerOrParams.signer !== undefined;
    const signer = isParams ? signerOrParams.signer : signerOrParams;
    const options = isParams ? signerOrParams : optionsArg;
    const inputActions = isParams ? signerOrParams.actions : (actionsArg ?? []);
    const atomic = options.atomic ?? false;
    const deadline = options.deadline ?? Math.floor(Date.now() / 1000) + 3600;
    const referrer = options.referrer ?? ethers_1.ethers.ZeroAddress;
    const estimatedGasFee = options.estimatedGasFee ?? 0n;
    const bundlerAddress = options.bundlerAddress ?? constants_js_1.BUNDLER;
    const actions = normalizeActions(inputActions, deadline);
    const bundler = new ethers_1.ethers.Contract(bundlerAddress, BUNDLER_ABI, signer);
    const pulls = actions.filter((a) => a.actionType === constants_js_1.ACTIONS.PULL);
    const rest = actions.filter((a) => a.actionType !== constants_js_1.ACTIONS.PULL);
    rest.sort((a, b) => (a.actionType === constants_js_1.ACTIONS.ADD_LIQUIDITY ? -1 : 0) - (b.actionType === constants_js_1.ACTIONS.ADD_LIQUIDITY ? -1 : 0));
    const totals = new Map();
    for (const p of pulls)
        totals.set(p.tokenA, (totals.get(p.tokenA) || 0n) + BigInt(p.amountA.toString()));
    const mergedPulls = [...totals.entries()].map(([token, amt]) => ({
        actionType: constants_js_1.ACTIONS.PULL,
        adapter: ethers_1.ethers.ZeroAddress,
        tokenA: token,
        tokenB: ethers_1.ethers.ZeroAddress,
        to: ethers_1.ethers.ZeroAddress,
        amountA: amt,
        amountB: 0n,
        deadline: 0,
        data: "0x"
    }));
    const ordered = [...mergedPulls, ...rest];
    const owner = await signer.getAddress();
    for (const p of mergedPulls) {
        const token = new ethers_1.ethers.Contract(p.tokenA, ERC20_ABI, signer);
        const allowance = await token.allowance(owner, bundlerAddress);
        if (allowance < p.amountA) {
            const approveTx = await token.approve(bundlerAddress, ethers_1.ethers.MaxUint256);
            await approveTx.wait();
        }
    }
    const createTokenCount = ordered.filter((a) => a.actionType === constants_js_1.ACTIONS.CREATE_TOKEN).length;
    const userActionCount = ordered.filter((a) => a.actionType !== constants_js_1.ACTIONS.PULL).length;
    const preview = await bundler.previewBundleCost(userActionCount, estimatedGasFee, createTokenCount);
    const tip = BigInt(preview[0].toString());
    const factoryFees = BigInt(preview[1].toString());
    const total = BigInt(preview[2].toString());
    let ethNeeded = 0n;
    for (const a of ordered) {
        if (a.actionType === constants_js_1.ACTIONS.SEND && a.tokenA === ethers_1.ethers.ZeroAddress)
            ethNeeded += BigInt(a.amountA.toString());
        if (a.actionType === constants_js_1.ACTIONS.WRAP)
            ethNeeded += BigInt(a.amountA.toString());
    }
    const extraEth = options.extraEth !== undefined ? BigInt(options.extraEth.toString()) : 0n;
    const valueToSend = options.value !== undefined ? BigInt(options.value.toString()) : total + ethNeeded + extraEth;
    const cleanActions = ordered.map((a) => ({
        actionType: a.actionType,
        adapter: a.adapter,
        tokenA: a.tokenA,
        tokenB: a.tokenB,
        to: a.to,
        amountA: a.amountA,
        amountB: a.amountB,
        deadline: a.deadline ?? deadline,
        data: a.data
    }));
    const tx = await bundler.executeActions(cleanActions, atomic, referrer, estimatedGasFee, { value: valueToSend, gasLimit: 5000000 });
    const receipt = await tx.wait();
    return {
        hash: receipt.hash,
        txHash: receipt.hash,
        receipt,
        tip,
        factoryFees,
        valueSent: valueToSend,
        successes: atomic ? Array(userActionCount).fill(true) : [],
        atomic
    };
}
async function executeBundleAtomic(signer, actions, options = {}) {
    return executeBundle(signer, actions, { ...options, atomic: true });
}
async function executeBundleNonAtomic(signer, actions, options = {}) {
    return executeBundle(signer, actions, { ...options, atomic: false });
}
