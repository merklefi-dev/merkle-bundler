import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Second bundle with wallet:", signer.address);

  const BUNDLER_V2 = ethers.getAddress("0xc6cB9DB43E69F1c6974123a5f968Ec3565761F0D");
  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const TARGET = ethers.getAddress("0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426");
  const ZERO = ethers.ZeroAddress;

  const saved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(saved.adapter);
  console.log("Using Adapter:", ADAPTER);
  console.log("Using Bundler V2:", BUNDLER_V2);

  // Action types, must match MerkleBundlerV2.sol
  const SEND = 0;
  const SWAP = 1;
  const ADD_LP = 2;
  const REMOVE_LP = 3;
  const WRAP = 4;
  const UNWRAP = 5;
  const ALL = ethers.MaxUint256;
  const LAST_TOKEN = 0;

  const weth = new ethers.Contract(
    WETH,
    ["function balanceOf(address) view returns (uint256)"],
    signer
  );
  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)"],
    signer
  );
  const bundler = new ethers.Contract(
    BUNDLER_V2,
    [
      "function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) payable",
      "function isAdapter(address) view returns (bool)",
    ],
    signer
  );

  console.log("Is adapter registered in V2:", await bundler.isAdapter(ADAPTER));
  console.log("WETH before:", (await weth.balanceOf(signer.address)).toString());
  console.log("MRKL before:", (await mrkl.balanceOf(signer.address)).toString());

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [3000]);
  const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [3000, 63060, 75120]);

  // Second bundle, dynamic, 1 tx, ADA SEND-nya
  const actions = [
    // 1. SEND 0.001 ETH ke target
    { actionType: SEND, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: TARGET, amountA: ethers.parseEther("0.001"), amountB: 0, deadline: 0, data: "0x" },
    // 2. WRAP semua sisa ETH yang dikirim ke WETH
    { actionType: WRAP, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: ZERO, amountA: ALL, amountB: 0, deadline: 0, data: "0x" },
    // 3. SWAP 0.002 WETH -> MRKL
    { actionType: SWAP, adapter: ADAPTER, tokenA: WETH, tokenB: MRKL, to: ZERO, amountA: ethers.parseEther("0.002"), amountB: 0, deadline, data: swapData },
    // 4. ADD LP pake SEMUA saldo WETH + MRKL di Bundler saat itu
    { actionType: ADD_LP, adapter: ADAPTER, tokenA: WETH, tokenB: MRKL, to: ZERO, amountA: ALL, amountB: ALL, deadline, data: lpData },
    // 5. REMOVE LP pake tokenId dari LP barusan (LAST_TOKEN = 0)
    { actionType: REMOVE_LP, adapter: ADAPTER, tokenA: WETH, tokenB: MRKL, to: ZERO, amountA: LAST_TOKEN, amountB: ALL, deadline, data: "0x" },
    // 6. UNWRAP semua sisa WETH jadi ETH
    { actionType: UNWRAP, adapter: ZERO, tokenA: WETH, tokenB: ZERO, to: ZERO, amountA: ALL, amountB: 0, deadline: 0, data: "0x" },
  ];

  // Value = SEND 0.001 + TIP 0.000005 + 0.01 untuk wrap/swap/LP
  const valueToSend = ethers.parseEther("0.001") + ethers.parseEther("0.000005") + ethers.parseEther("0.01");
  console.log("Calling executeActions: SEND + WRAP + SWAP + LP + REMOVE + UNWRAP...");
  console.log("Value sent:", ethers.formatEther(valueToSend), "ETH");

  const tx = await bundler.executeActions(actions, false, ZERO, { value: valueToSend });
  console.log("Tx sent:", tx.hash);
  const receipt = await tx.wait();
  console.log("Tx status:", receipt.status);
  console.log("Gas used:", receipt.gasUsed.toString());

  console.log("WETH after:", (await weth.balanceOf(signer.address)).toString());
  console.log("MRKL after:", (await mrkl.balanceOf(signer.address)).toString());
  console.log("Second bundle SUCCESS");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});