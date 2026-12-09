import { ethers } from "ethers";
import { findRoute, executeBundle, ACTIONS } from "../src/index";
import { WETH } from "../src/constants";

async function main() {
  const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
  const signer = new ethers.Wallet(process.env.PRIVATE_KEY as string, provider);
  console.log("Signer:", signer.address);

  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const ADAPTER_UNISWAP = "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23";

  const amountIn = ethers.parseEther("0.01");
  console.log("Finding route WETH -> USDC...");
  const route = await findRoute(provider, WETH, USDC, amountIn);
  console.log("Route:", route);

  const actions = [
    {
      actionType: 1,
      adapter: ADAPTER_UNISWAP,
      tokenA: WETH,
      tokenB: USDC,
      amountIn: amountIn,
      amountOutMin: 0n,
      fee: 3000,
      recipient: signer.address,
      extraData: "0x",
      deadline: Math.floor(Date.now() / 1000) + 3600,
      value: 0n,
      amountA: amountIn,
      amountB: 0n,
    },
  ];

  console.log("Executing bundle...");
  const result = await executeBundle(signer, actions as any);
  console.log("Result:", result);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});