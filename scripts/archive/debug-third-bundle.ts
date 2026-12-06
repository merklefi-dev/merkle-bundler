import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Debug third bundle step by step, atomic=true, wallet:", signer.address);

  const bundlerSaved = JSON.parse(fs.readFileSync("deployed-bundler-v2.json", "utf8"));
  const BUNDLER_V2 = ethers.getAddress(bundlerSaved.bundlerV2);
  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter);

  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const TARGET = ethers.getAddress("0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426");
  const ZERO = ethers.ZeroAddress;

  const SEND = 0;
  const SWAP = 1;
  const ADD_LP = 2;
  const REMOVE_LP = 3;
  const UNWRAP = 5;
  const PULL = 6;
  const ALL = ethers.MaxUint256;
  const LAST_TOKEN = 0;

  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const weth = new ethers.Contract(
    WETH,
    ["function balanceOf(address) view returns (uint256)"],
    signer
  );
  const bundler = new ethers.Contract(
    BUNDLER_V2,
    ["function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) payable"],
    signer
  );

  const pullAmount = ethers.parseEther("100");
  console.log("Approving 100 MRKL...");
  await (await mrkl.approve(BUNDLER_V2, pullAmount)).wait();
  console.log("Approve done");

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [3000]);
  const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [3000, 63060, 75120]);

  async function tryStep(name: string, actions: any[], value: bigint) {
    console.log("\n--- Trying:", name, "---");
    try {
      await bundler.executeActions.staticCall(actions, true, ZERO, { value });
      console.log("PASSED:", name);
      return true;
    } catch (e: any) {
      console.log("FAILED:", name);
      console.log("Reason:", e.message?.slice(0, 600));
      return false;
    }
  }

  // Step 1: PULL alone, atomic=true
  const okPull = await tryStep("PULL 100 MRKL", [{ actionType: PULL, adapter: ZERO, tokenA: MRKL, tokenB: ZERO, to: ZERO, amountA: pullAmount, amountB: 0, deadline: 0, data: "0x" }], 0n);
  if (!okPull) return;

  // Step 2: PULL + SWAP, atomic=true, this is where Bundler has balance
  const okSwap = await tryStep("PULL + SWAP 50 MRKL -> WETH", [
    { actionType: PULL, adapter: ZERO, tokenA: MRKL, tokenB: ZERO, to: ZERO, amountA: pullAmount, amountB: 0, deadline: 0, data: "0x" },
    { actionType: SWAP, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: ZERO, amountA: ethers.parseEther("50"), amountB: 0, deadline, data: swapData },
  ], 0n);
  if (!okSwap) return;

  // Step 3: PULL + SWAP + ADD_LP
  const okLp = await tryStep("PULL + SWAP + ADD_LP ALL", [
    { actionType: PULL, adapter: ZERO, tokenA: MRKL, tokenB: ZERO, to: ZERO, amountA: pullAmount, amountB: 0, deadline: 0, data: "0x" },
    { actionType: SWAP, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: ZERO, amountA: ethers.parseEther("50"), amountB: 0, deadline, data: swapData },
    { actionType: ADD_LP, adapter: ADAPTER, tokenA: WETH, tokenB: MRKL, to: ZERO, amountA: ALL, amountB: ALL, deadline, data: lpData },
  ], 0n);
  if (!okLp) return;

  // Step 4: PULL + SWAP + ADD_LP + REMOVE
  const okRemove = await tryStep("PULL + SWAP + ADD_LP + REMOVE", [
    { actionType: PULL, adapter: ZERO, tokenA: MRKL, tokenB: ZERO, to: ZERO, amountA: pullAmount, amountB: 0, deadline: 0, data: "0x" },
    { actionType: SWAP, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: ZERO, amountA: ethers.parseEther("50"), amountB: 0, deadline, data: swapData },
    { actionType: ADD_LP, adapter: ADAPTER, tokenA: WETH, tokenB: MRKL, to: ZERO, amountA: ALL, amountB: ALL, deadline, data: lpData },
    { actionType: REMOVE_LP, adapter: ADAPTER, tokenA: WETH, tokenB: MRKL, to: ZERO, amountA: LAST_TOKEN, amountB: ALL, deadline, data: "0x" },
  ], 0n);
  if (!okRemove) return;

  // Step 5: Full, with SEND + UNWRAP
  await tryStep("FULL PULL + SWAP + LP + REMOVE + SEND + UNWRAP", [
    { actionType: PULL, adapter: ZERO, tokenA: MRKL, tokenB: ZERO, to: ZERO, amountA: pullAmount, amountB: 0, deadline: 0, data: "0x" },
    { actionType: SWAP, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: ZERO, amountA: ethers.parseEther("50"), amountB: 0, deadline, data: swapData },
    { actionType: ADD_LP, adapter: ADAPTER, tokenA: WETH, tokenB: MRKL, to: ZERO, amountA: ALL, amountB: ALL, deadline, data: lpData },
    { actionType: REMOVE_LP, adapter: ADAPTER, tokenA: WETH, tokenB: MRKL, to: ZERO, amountA: LAST_TOKEN, amountB: ALL, deadline, data: "0x" },
    { actionType: SEND, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: TARGET, amountA: ethers.parseEther("0.0005"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: UNWRAP, adapter: ZERO, tokenA: WETH, tokenB: ZERO, to: ZERO, amountA: ALL, amountB: 0, deadline: 0, data: "0x" },
  ], ethers.parseEther("0.0005") + ethers.parseEther("0.000005"));

  console.log("\nDebug done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});