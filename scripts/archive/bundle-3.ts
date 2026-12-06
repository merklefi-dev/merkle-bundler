import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Third bundle, wallet:", signer.address);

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
  const WRAP = 4;
  const UNWRAP = 5;
  const PULL = 6;
  const ALL = ethers.MaxUint256;
  const LAST_TOKEN = 0;

  const weth = new ethers.Contract(
    WETH,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const bundler = new ethers.Contract(
    BUNDLER_V2,
    ["function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) payable"],
    signer
  );

  console.log("Using Bundler V2:", BUNDLER_V2);
  console.log("Using Adapter:", ADAPTER);
  console.log("MRKL before:", (await mrkl.balanceOf(signer.address)).toString());
  console.log("WETH before:", (await weth.balanceOf(signer.address)).toString());
  console.log("ETH before:", ethers.formatEther(await ethers.provider.getBalance(signer.address)));

  // Approve Bundler to pull MRKL, needed for PULL action
  const pullAmount = ethers.parseEther("100");
  console.log("Approving Bundler to pull 100 MRKL...");
  await (await mrkl.approve(BUNDLER_V2, pullAmount)).wait();
  console.log("Approve done");

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [3000]);
  const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [3000, 63060, 75120]);

  // Third bundle: 6 actions in contract (1 PULL auto + 5 user actions), PULL is hidden in UI
  const actions = [
    // 0. PULL 100 MRKL from wallet to Bundler, auto-inserted by frontend, hidden in UI
    { actionType: PULL, adapter: ZERO, tokenA: MRKL, tokenB: ZERO, to: ZERO, amountA: pullAmount, amountB: 0, deadline: 0, data: "0x" },
    // 1. SWAP 50 MRKL -> WETH
    { actionType: SWAP, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: ZERO, amountA: ethers.parseEther("50"), amountB: 0, deadline, data: swapData },
    // 2. ADD_LP with ALL WETH + ALL MRKL left in Bundler
    { actionType: ADD_LP, adapter: ADAPTER, tokenA: WETH, tokenB: MRKL, to: ZERO, amountA: ALL, amountB: ALL, deadline, data: lpData },
    // 3. REMOVE LP just created, using LAST_TOKEN
    { actionType: REMOVE_LP, adapter: ADAPTER, tokenA: WETH, tokenB: MRKL, to: ZERO, amountA: LAST_TOKEN, amountB: ALL, deadline, data: "0x" },
    // 4. SEND 0.0005 ETH to target, from ETH value sent
    { actionType: SEND, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: TARGET, amountA: ethers.parseEther("0.0005"), amountB: 0, deadline: 0, data: "0x" },
    // 5. UNWRAP ALL remaining WETH to ETH
    { actionType: UNWRAP, adapter: ZERO, tokenA: WETH, tokenB: ZERO, to: ZERO, amountA: ALL, amountB: 0, deadline: 0, data: "0x" },
  ];

  // Value = SEND 0.0005 + TIP 0.000005
  const valueToSend = ethers.parseEther("0.0005") + ethers.parseEther("0.000005");
  console.log("Calling executeActions: PULL + SWAP + LP + REMOVE + SEND + UNWRAP...");
  console.log("Value sent:", ethers.formatEther(valueToSend), "ETH");

  const tx = await bundler.executeActions(actions, true, ZERO, { value: valueToSend });
  console.log("Tx sent:", tx.hash);
  const receipt = await tx.wait();
  console.log("Tx status:", receipt.status);
  console.log("Gas used:", receipt.gasUsed.toString());

  console.log("MRKL after:", (await mrkl.balanceOf(signer.address)).toString());
  console.log("WETH after:", (await weth.balanceOf(signer.address)).toString());
  console.log("ETH after:", ethers.formatEther(await ethers.provider.getBalance(signer.address)));
  console.log("Third bundle SUCCESS if MRKL back to wallet via auto-sweep and ETH increased");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});