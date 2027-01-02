"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CREATION_FEE = void 0;
exports.buildCreateTokenAction = buildCreateTokenAction;
exports.createToken = createToken;
exports.getCreateTokenFee = getCreateTokenFee;
const ethers_1 = require("ethers");
const constants_js_1 = require("./constants.js");
const executeBundle_js_1 = require("./executeBundle.js");
exports.CREATION_FEE = constants_js_1.CREATE_TOKEN_FEE;
function buildCreateTokenAction(p) {
    const deadline = p.deadline ?? Math.floor(Date.now() / 1000) + 3600;
    const data = ethers_1.ethers.AbiCoder.defaultAbiCoder().encode(["string", "string", "uint256", "uint8", "bool", "string"], [
        p.name,
        p.symbol,
        p.initialSupply ?? p.supply ?? 0n,
        p.decimals ?? 18,
        p.mintable ?? false,
        p.logoURI ?? ""
    ]);
    return {
        actionType: constants_js_1.ACTIONS.CREATE_TOKEN,
        adapter: ethers_1.ethers.ZeroAddress,
        tokenA: ethers_1.ethers.ZeroAddress,
        tokenB: ethers_1.ethers.ZeroAddress,
        to: p.to ?? p.recipient ?? ethers_1.ethers.ZeroAddress,
        amountA: constants_js_1.CREATE_TOKEN_FEE,
        amountB: 0n,
        deadline,
        data
    };
}
async function createToken(signer, p) {
    const action = buildCreateTokenAction(p);
    return (0, executeBundle_js_1.executeBundle)(signer, [action], { atomic: false });
}
function getCreateTokenFee() {
    return constants_js_1.CREATE_TOKEN_FEE;
}
