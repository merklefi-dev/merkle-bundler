import "dotenv/config";
import { ethers } from "ethers";
import { executeBundle, findRoute, ACTIONS, WETH, USDC, BUNDLER_V8 } from "../../sdk/dist/index.js";

const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
const signer = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const me = await signer.getAddress();
const ZERO = ethers.ZeroAddress;
const deadline = Math.floor(Date.now() / 1000) + 1200;
console.log("wallet:", me);
console.log("bundler:", BUNDLER_V8);
const route = await findRoute({ tokenIn: WETH, tokenOut: USDC, amountIn: ethers.parseEther("0.01") });
console.log("route:", route.dex, route.fee, route.amountOut.toString());
const result = await executeBundle({
  signer,
  atomic: true,
  actions: [
    { actionType: ACTIONS.WRAP, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: me, amountA: ethers.parseEther("0.001"), amountB: 0n, deadline, data: "0x" },
    { actionType: ACTIONS.SEND, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: me, amountA: ethers.parseEther("0.0001"), amountB: 0n, deadline, data: "0x" },
  ],
});
console.log("result:", result);