import "dotenv/config";
import { ethers } from "ethers";
import { executeBundle, ACTIONS, USDC, WETH } from "@merklefi/sdk";

async function main() {
  const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
  const signer = new ethers.Wallet(process.env.PRIVATE_KEY!, provider);
  const me = await signer.getAddress();
  const deadline = Math.floor(Date.now() / 1000) + 3600;

  const result = await executeBundle(signer, [
    {
      actionType: ACTIONS.SEND,
      tokenA: USDC,
      to: me,
      amountA: ethers.parseUnits("10", 18),
      deadline,
    },
    {
      actionType: ACTIONS.SWAP,
      tokenA: WETH,
      tokenB: USDC,
      amountA: ethers.parseEther("0.01"),
      deadline,
    },
  ], { atomic: true });

  console.log("Bundle tx:", result.txHash);
  console.log("Atomic:", result.atomic);
  console.log("Success:", result.successes);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
