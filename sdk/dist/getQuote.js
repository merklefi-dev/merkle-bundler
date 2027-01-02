"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getQuote = getQuote;
const ethers_1 = require("ethers");
const constants_js_1 = require("./constants.js");
const quoteHelper_js_1 = require("./quoteHelper.js");
const QUOTER_V2_ABI = [
    "function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96) params) external returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)",
];
async function getQuote(provider, tokenIn, tokenOut, amountIn, fee = 3000, chainId) {
    try {
        const cid = chainId ?? Number((await provider.getNetwork()).chainId);
        if (constants_js_1.VENUES_BY_CHAIN[cid]) {
            const quotes = await (0, quoteHelper_js_1.quoteAllPools)(provider, cid, tokenIn, tokenOut, amountIn);
            if (quotes.length > 0)
                return quotes[0].amountOut;
        }
    }
    catch { }
    try {
        const quoter = new ethers_1.ethers.Contract(constants_js_1.UNI_QUOTER, QUOTER_V2_ABI, provider);
        const result = await quoter.quoteExactInputSingle.staticCall({
            tokenIn,
            tokenOut,
            amountIn,
            fee,
            sqrtPriceLimitX96: 0,
        });
        const amountOut = result[0];
        return amountOut;
    }
    catch {
        return 0n;
    }
}
