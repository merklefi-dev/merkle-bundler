import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Debug fourth FIXED step by step, wallet:", signer.address);

  const bundlerSaved = JSON.parse(fs.readFileSync("deployed-bundler-v2.json", "utf8"));
  const BUNDLER = ethers.getAddress(bundlerSaved.bundlerV2);
  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter);

  const WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const TARGET = ethers.getAddress("0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426");
  const ZERO = ethers.ZeroAddress;

  const SEND = 0;
  const SWAP = 1;
  const ADD_LP = 2;
  const REMOVE_LP = 3;
  const UNWRAP = 5;
  const PULL = 6;
  const FEE = 3000;

  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const bundler = new ethers.Contract(
    BUNDLER,
    ["function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) payable", "function isAdapter(address) view returns (bool)"],
    signer
  );

  console.log("Bundler:", BUNDLER);
  console.log("Adapter:", ADAPTER);
  console.log("Is adapter registered?", await bundler.isAdapter(ADAPTER));
  if (!(await bundler.isAdapter(ADAPTER))) {
    console.log("STOP: adapter belum registered, jalanin register dulu");
    return;
  }

  await (await mrkl.approve(BUNDLER, ethers.parseEther("100"))).wait();
  console.log("Approved Bundler for 100 MRKL");

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const pull = { actionType: PULL, adapter: ZERO, tokenA: MRKL, tokenB: ZERO, to: ZERO, amountA: ethers.parseEther("100"), amountB: 0, deadline: 0, data: "0x" };
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [FEE]);
  const swap = { actionType: SWAP, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: ZERO, amountA: ethers.parseEther("1"), amountB: 0, deadline, data: swapData };
  const send = { actionType: SEND, adapter: ZERO, tokenA: MRKL, tokenB: ZERO, to: TARGET, amountA: ethers.parseEther("20"), amountB: 0, deadline: 0, data: "0x" };
  const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [FEE, -69960, -68040]);
  const addLp = { actionType: ADD_LP, adapter: ADAPTER, tokenA: WETH, tokenB: MRKL, to: ZERO, amountA: ethers.parseEther("0.001"), amountB: ethers.parseEther("1"), deadline, data: lpData };
  const removeLp = { actionType: REMOVE_LP, adapter: ADAPTER, tokenA: WETH, tokenB: MRKL, to: ZERO, amountA: 0, amountB: 0, deadline, data: "0x" };
  const unwrap = { actionType: UNWRAP, adapter: ZERO, tokenA: WETH, tokenB: ZERO, to: ZERO, amountA: ethers.parseEther("100"), amountB: 0, deadline: 0, data: "0x" };

  const tests: [string, any[]][] = [
    ["PULL + SWAP", [pull, swap]],
    ["PULL + SWAP + SEND", [pull, swap, send]],
    ["PULL + SWAP + SEND + ADD_LP", [pull, swap, send, addLp]],
    ["PULL + SWAP + SEND + ADD_LP + REMOVE_LP", [pull, swap, send, addLp, removeLp]],
    ["FULL", [pull, swap, send, addLp, removeLp, unwrap]],
  ];

  for (const [name, actions] of tests) {
    console.log(`\n--- Trying: ${name} ---`);
    try {
      await bundler.executeActions.staticCall(actions, true, ZERO, { value: ethers.parseEther("0.000005") });
      console.log(`PASSED: ${name}`);
    } catch (e: any) {
      console.log(`FAILED: ${name}`);
      console.log("Reason:", e.message?.slice(0, 500));
      console.log("STOP di sini");
      break;
    }
  }

  // Tes adapter.swap langsung, bypass Bundler, biar ketauan adapter-nya atau Bundler-nya
  console.log("\n--- Direct adapter.swap 1 MRKL -> WETH, bypass Bundler ---");
  const adapter = new ethers.Contract(
    ADAPTER,
    ["function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256 deadline, bytes data) returns (uint256)"],
    signer
  );
  await (await mrkl.approve(ADAPTER, ethers.parseEther("1"))).wait();
  try {
    const out = await adapter.swap.staticCall(MRKL, WETH, ethers.parseEther("1"), 0, deadline, swapData);
    console.log("PASSED direct adapter.swap, out =", ethers.formatEther(out), "WETH");
  } catch (e: any) {
    console.log("FAILED direct adapter.swap:", e.message?.slice(0, 500));
    console.log("Berarti adapter-nya yang masih bermasalah, bukan Bundler-nya");
  }

  console.log("\nDebug done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});