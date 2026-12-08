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
  const to = await signer.getAddress();

  const pullTK = { actionType: ACTIONS.PULL, adapter: ethers.ZeroAddress, tokenA: TK, tokenB: ethers.ZeroAddress, to: BUNDLER_V4, amountA: ethers.parseEther("1"), amountB: 0n, deadline, data: "0x" };
  const pullWETH = { actionType: ACTIONS.PULL, adapter: ethers.ZeroAddress, tokenA: WETH, tokenB: ethers.ZeroAddress, to: BUNDLER_V4, amountA: ethers.parseEther("0.001"), amountB: 0n, deadline, data: "0x" };

  console.log("=== PULL + SEND ===");
  try {
    const send = { actionType: ACTIONS.SEND, adapter: ethers.ZeroAddress, tokenA: TK, tokenB: ethers.ZeroAddress, to, amountA: ethers.parseEther("1"), amountB: 0n, deadline, data: "0x" };
    const tx = await bundler.executeActionsWithTip([pullTK, send], true, ethers.ZeroAddress, tip, { value: tip });
    const r = await tx.wait();
    console.log("PULL+SEND SUKSES", tx.hash, "status", r?.status);
  } catch (e: any) { console.log("PULL+SEND GAGAL", e.message.slice(0, 400)); }

  console.log("=== PULL + SWAP TK -> WETH ===");
  try {
    const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [500]);
    const swap = { actionType: ACTIONS.SWAP, adapter: ADAPTERS.UniswapV3, tokenA: TK, tokenB: WETH, to, amountA: ethers.parseEther("1"), amountB: 0n, deadline, data: swapData };
    const tx = await bundler.executeActionsWithTip([pullTK, swap], true, ethers.ZeroAddress, tip, { value: tip });
    const r = await tx.wait();
    console.log("PULL+SWAP SUKSES", tx.hash, "status", r?.status);
  } catch (e: any) { console.log("PULL+SWAP GAGAL", e.message.slice(0, 400)); }

  console.log("=== PULL + UNWRAP ===");
  try {
    const unwrap = { actionType: ACTIONS.UNWRAP, adapter: ethers.ZeroAddress, tokenA: WETH, tokenB: ethers.ZeroAddress, to, amountA: ethers.parseEther("0.001"), amountB: 0n, deadline, data: "0x" };
    const tx = await bundler.executeActionsWithTip([pullWETH, unwrap], true, ethers.ZeroAddress, tip, { value: tip });
    const r = await tx.wait();
    console.log("PULL+UNWRAP SUKSES", tx.hash, "status", r?.status);
  } catch (e: any) { console.log("PULL+UNWRAP GAGAL", e.message.slice(0, 400)); }
}
main().catch((e) => { console.error(e); process.exit(1); });