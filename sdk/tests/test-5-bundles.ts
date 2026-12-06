import "dotenv/config";
import { ethers } from "ethers";
import { BUNDLER_V4, ADAPTERS, ACTIONS, WETH } from "../constants";

async function main() {
  const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
  const signer = new ethers.Wallet(process.env.PRIVATE_KEY as string, provider);
  const bundler = new ethers.Contract(BUNDLER_V4, ["function executeActionsWithTip(tuple(uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address tokenOut, uint256 tip) payable"], signer);
  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const tip = ethers.parseEther("0.000001");
  const TK = "0x157be6124F94d7c76Afca912DA10E32AFdE67152";

  console.log("=== CREATE_POOL TK-WETH fee 500 ===");
  const fee = 500;
  const sqrtPrice = BigInt(Math.floor(Math.sqrt(1) * 2 ** 96));
  const poolData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [fee, sqrtPrice]);
  const poolActions = [
    { actionType: ACTIONS.CREATE_POOL, adapter: ADAPTERS.UniswapV3, tokenA: TK, tokenB: WETH, to: ethers.ZeroAddress, amountA: 0n, amountB: 0n, deadline, data: poolData },
  ];
  try {
    const tx = await bundler.executeActionsWithTip(poolActions, true, ethers.ZeroAddress, tip, { value: tip });
    const r = await tx.wait();
    console.log("CREATE_POOL SUKSES", tx.hash, "status", r?.status);
  } catch (e: any) {
    console.log("CREATE_POOL GAGAL", e.message.slice(0, 600));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });