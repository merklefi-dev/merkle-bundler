import "dotenv/config";
import { ethers } from "ethers";
import { findRoute, executeBundle, ACTIONS } from "./index";

async function main() {
  console.log("len:", process.env.PRIVATE_KEY?.length);
  console.log("start:", process.env.PRIVATE_KEY?.slice(0, 4));
  const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
  const provider = new ethers.JsonRpcProvider(RPC);
  const signer = new ethers.Wallet(process.env.PRIVATE_KEY as string, provider);

  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const TOKEN = "0x37b43d304A9804Aa3143c23762C58da099e82c28";

  const route = await findRoute(provider, WETH, TOKEN, ethers.parseEther("0.001"));
  console.log("Route:", route.dex, route.amountOut.toString());

  const actions = [
    {
      action: ACTIONS.SWAP,
      tokenIn: WETH,
      tokenOut: TOKEN,
      amountIn: ethers.parseEther("0.001"),
      amountOutMin: (route.amountOut * 95n) / 100n,
      fee: route.fee,
      recipient: signer.address,
      extraData: "0x",
    },
  ];

  const result = await executeBundle(signer, actions);
  console.log("Bundle executed:", result.hash);
}

main().catch((e) => {
  console.error("Execute failed:", e);
  process.exit(1);
});