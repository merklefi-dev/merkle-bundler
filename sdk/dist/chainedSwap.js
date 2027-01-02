"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildChainedSwapActions = buildChainedSwapActions;
exports.buildWethToUsdcToNvdaActions = buildWethToUsdcToNvdaActions;
const ethers_1 = require("ethers");
const constants_js_1 = require("./constants.js");
function buildChainedSwapActions(p) {
    const adapter1 = p.adapter ?? constants_js_1.ADAPTERS.UniswapV3;
    const adapter2 = p.adapterMid ?? constants_js_1.ADAPTERS.UniswapV3;
    const deadline = p.deadline ?? Math.floor(Date.now() / 1000) + 3600;
    const pull = {
        actionType: constants_js_1.ACTIONS.PULL,
        adapter: ethers_1.ethers.ZeroAddress,
        tokenA: p.tokenIn,
        tokenB: ethers_1.ethers.ZeroAddress,
        to: ethers_1.ethers.ZeroAddress,
        amountA: p.amountIn,
        amountB: 0n,
        deadline,
        data: "0x"
    };
    const swap1 = {
        actionType: constants_js_1.ACTIONS.SWAP,
        adapter: adapter1,
        tokenA: p.tokenIn,
        tokenB: p.tokenMid,
        to: ethers_1.ethers.ZeroAddress,
        amountA: p.amountIn,
        amountB: 0n,
        deadline,
        data: ethers_1.ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000])
    };
    const swap2 = {
        actionType: constants_js_1.ACTIONS.SWAP,
        adapter: adapter2,
        tokenA: p.tokenMid,
        tokenB: p.tokenOut,
        to: p.to,
        amountA: 0n,
        amountB: 0n,
        deadline,
        data: ethers_1.ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000])
    };
    return [pull, swap1, swap2];
}
function buildWethToUsdcToNvdaActions(amountIn, to, nvdaAddress) {
    return buildChainedSwapActions({
        tokenIn: constants_js_1.WETH,
        tokenMid: constants_js_1.USDC,
        tokenOut: nvdaAddress,
        amountIn,
        to
    });
}
