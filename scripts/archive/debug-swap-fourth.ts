import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Debug SWAP in fourth bundle, wallet:", signer.address);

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
  const PULL = 6;

  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)", "function allowance(address owner, address spender) view returns (uint256)"],
    signer
  );
  const bundler = new ethers.Contract(
    BUNDLER_V2,
    ["function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) payable"],
    signer
  );
  const adapter = new ethers.Contract(
    ADAPTER,
    ["function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256 deadline, bytes data) returns (uint256)"],
    signer
  );

  console.log("MRKL balance:", ethers.formatEther(await mrkl.balanceOf(signer.address)));
  console.log("Bundler:", BUNDLER_V2);
  console.log("Adapter:", ADAPTER);

  // Test 1: PULL + SEND TOKEN, skip SWAP
  const pullAmount = ethers.parseEther("100");
  await (await mrkl.approve(BUNDLER_V2, pullAmount)).wait();
  console.log("\nApproved Bundler for 100 MRKL");

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const pull = { actionType: PULL, adapter: ZERO, tokenA: MRKL, tokenB: ZERO, to: ZERO, amountA: pullAmount, amountB: 0, deadline: 0, data: "0x" };
  const sendToken = { actionType: SEND, adapter: ZERO, tokenA: MRKL, tokenB: ZERO, to: TARGET, amountA: ethers.parseEther("20"), amountB: 0, deadline: 0, data: "0x" };

  console.log("\n--- Test 1: PULL + SEND TOKEN (no SWAP) ---");
  try {
    await bundler.executeActions.staticCall([pull, sendToken], true, ZERO, { value: ethers.parseEther("0.000005") });
    console.log("PASSED: PULL + SEND TOKEN works, so PULL is fine, SWAP is the problem");
  } catch (e: any) {
    console.log("FAILED: PULL + SEND TOKEN");
    console.log("Reason:", e.message?.slice(0, 400));
  }

  // Test 2: SWAP direct via adapter, no Bundler
  console.log("\n--- Test 2: SWAP direct via adapter, 30 MRKL -> WETH ---");
  await (await mrkl.approve(ADAPTER, ethers.parseEther("30"))).wait();
  console.log("Approved Adapter for 30 MRKL, allowance:", ethers.formatEther(await mrkl.allowance(signer.address, ADAPTER)));
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [3000]);
  try {
    const out = await adapter.swap.staticCall(MRKL, WETH, ethers.parseEther("30"), 0, deadline, swapData);
    console.log("PASSED: Direct SWAP works, out =", ethers.formatEther(out), "WETH");
    console.log("So Bundler SWAP path is broken, not pool / adapter");
  } catch (e: any) {
    console.log("FAILED: Direct SWAP also fails");
    console.log("Reason:", e.message?.slice(0, 500));
    console.log("So pool / adapter is the problem, not Bundler");
  }

  console.log("\nDebug done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});