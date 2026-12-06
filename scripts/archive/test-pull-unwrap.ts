import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Test PULL + UNWRAP + Auto-sweep, wallet:", signer.address);

  const bundlerSaved = JSON.parse(fs.readFileSync("deployed-bundler-v2.json", "utf8"));
  const BUNDLER_V2 = ethers.getAddress(bundlerSaved.bundlerV2);
  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const ZERO = ethers.ZeroAddress;

  const PULL = 6;
  const UNWRAP = 5;
  const SEND = 0;
  const ALL = ethers.MaxUint256;

  const weth = new ethers.Contract(
    WETH,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)", "function deposit() payable"],
    signer
  );
  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)"],
    signer
  );
  const bundler = new ethers.Contract(
    BUNDLER_V2,
    ["function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) payable"],
    signer
  );

  // Ensure user has some WETH to test PULL, wrap 0.005 ETH if WETH is 0
  let wethBal = await weth.balanceOf(signer.address);
  console.log("WETH before:", wethBal.toString());
  if (wethBal === 0n) {
    console.log("Wrapping 0.005 ETH to WETH for test...");
    await (await weth.deposit({ value: ethers.parseEther("0.005") })).wait();
    wethBal = await weth.balanceOf(signer.address);
    console.log("WETH after wrap:", wethBal.toString());
  }

  // Approve Bundler to PULL WETH
  console.log("Approving Bundler to PULL WETH...");
  await (await weth.approve(BUNDLER_V2, wethBal)).wait();
  console.log("Approved");

  const ethBefore = await ethers.provider.getBalance(signer.address);
  console.log("ETH before:", ethers.formatEther(ethBefore));
  console.log("MRKL before:", (await mrkl.balanceOf(signer.address)).toString());

  // Bundle: PULL ALL WETH from wallet, then UNWRAP ALL
  // Auto-sweep should return nothing leftover, ETH refunded
  const actions = [
    { actionType: PULL, adapter: ZERO, tokenA: WETH, tokenB: ZERO, to: ZERO, amountA: ALL, amountB: 0, deadline: 0, data: "0x" },
    { actionType: UNWRAP, adapter: ZERO, tokenA: WETH, tokenB: ZERO, to: ZERO, amountA: ALL, amountB: 0, deadline: 0, data: "0x" },
  ];

  console.log("Calling executeActions: PULL ALL WETH + UNWRAP ALL...");
  const tx = await bundler.executeActions(actions, true, ZERO, { value: 0 });
  console.log("Tx sent:", tx.hash);
  const receipt = await tx.wait();
  console.log("Tx status:", receipt.status);
  console.log("Gas used:", receipt.gasUsed.toString());

  console.log("WETH after:", (await weth.balanceOf(signer.address)).toString());
  console.log("ETH after:", ethers.formatEther(await ethers.provider.getBalance(signer.address)));
  console.log("MRKL after:", (await mrkl.balanceOf(signer.address)).toString());
  console.log("PULL + UNWRAP + Auto-sweep test SUCCESS if WETH 0 and ETH nambah");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});