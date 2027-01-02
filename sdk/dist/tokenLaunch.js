"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildTokenLaunchActions = buildTokenLaunchActions;
const ethers_1 = require("ethers");
const constants_js_1 = require("./constants.js");
const createToken_js_1 = require("./createToken.js");
function buildTokenLaunchActions(p) {
    const actions = [];
    const tokenB = p.tokenB ?? constants_js_1.WETH;
    const fee = p.fee ?? 3000;
    const deadline = p.deadline ?? Math.floor(Date.now() / 1000) + 3600;
    const sqrtPriceX96 = p.sqrtPriceX96 ?? 79228162514264337593543950336n;
    const initialSupply = p.tokenParams.initialSupply ?? p.tokenParams.supply ?? 0n;
    const lpAmountA = p.lpAmountA ?? 0n;
    const lpAmountB = p.lpAmountB ?? 0n;
    actions.push((0, createToken_js_1.buildCreateTokenAction)(p.tokenParams));
    if (p.wantPool) {
        actions.push({
            actionType: constants_js_1.ACTIONS.CREATE_POOL,
            adapter: constants_js_1.ADAPTERS.UniswapV3,
            tokenA: ethers_1.ethers.ZeroAddress,
            tokenB: tokenB,
            to: ethers_1.ethers.ZeroAddress,
            amountA: 0n,
            amountB: 0n,
            deadline,
            data: ethers_1.ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [fee, sqrtPriceX96])
        });
    }
    if (p.wantLP) {
        actions.push({
            actionType: constants_js_1.ACTIONS.ADD_LIQUIDITY,
            adapter: constants_js_1.ADAPTERS.UniswapV3,
            tokenA: ethers_1.ethers.ZeroAddress,
            tokenB: tokenB,
            to: p.to,
            amountA: lpAmountA,
            amountB: lpAmountB,
            deadline,
            data: ethers_1.ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [fee, -887220, 887220])
        });
    }
    const remainder = initialSupply - (p.wantLP ? lpAmountA : 0n);
    if (remainder > 0n) {
        actions.push({
            actionType: constants_js_1.ACTIONS.SEND,
            adapter: ethers_1.ethers.ZeroAddress,
            tokenA: ethers_1.ethers.ZeroAddress,
            tokenB: ethers_1.ethers.ZeroAddress,
            to: p.to,
            amountA: remainder,
            amountB: 0n,
            deadline,
            data: "0x"
        });
    }
    return actions;
}
