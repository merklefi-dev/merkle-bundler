import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Testing max 5 validation, wallet:", signer.address);

  const bundlerSaved = JSON.parse(fs.readFileSync("deployed-bundler-v2.json", "utf8"));
  const BUNDLER_V2 = ethers.getAddress(bundlerSaved.bundlerV2);
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const ZERO = ethers.ZeroAddress;

  const SEND = 0;
  const PULL = 6;

  const mrkl = new ethers.Contract(
    MRKL,
    ["function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const bundler = new ethers.Contract(
    BUNDLER_V2,
    ["function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) payable"],
    signer
  );

  // Approve Bundler to pull 1 MRKL, so PULL does not fail
  console.log("Approving Bundler to pull 1 MRKL for test...");
  await (await mrkl.approve(BUNDLER_V2, ethers.parseEther("1"))).wait();
  console.log("Approve done");

  // Test 1: 5 user actions + 1 PULL auto = should PASS (PULL not counted)
  const fiveActions = [
    { actionType: PULL, adapter: ZERO, tokenA: MRKL, tokenB: ZERO, to: ZERO, amountA: ethers.parseEther("1"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: SEND, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: signer.address, amountA: ethers.parseEther("0.0001"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: SEND, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: signer.address, amountA: ethers.parseEther("0.0001"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: SEND, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: signer.address, amountA: ethers.parseEther("0.0001"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: SEND, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: signer.address, amountA: ethers.parseEther("0.0001"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: SEND, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: signer.address, amountA: ethers.parseEther("0.0001"), amountB: 0, deadline: 0, data: "0x" },
  ];
  console.log("\n--- Test 1: 5 user actions + 1 PULL (should PASS) ---");
  try {
    await bundler.executeActions.staticCall(fiveActions, true, ZERO, { value: ethers.parseEther("0.001") });
    console.log("PASSED: 5 user actions accepted");
  } catch (e: any) {
    console.log("FAILED: 5 user actions rejected, reason:", e.message?.slice(0, 300));
  }

  // Test 2: 6 user actions = should REVERT Max 5
  const sixActions = [
    ...fiveActions,
    { actionType: SEND, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: signer.address, amountA: ethers.parseEther("0.0001"), amountB: 0, deadline: 0, data: "0x" },
  ];
  console.log("\n--- Test 2: 6 user actions (should REVERT Max 5) ---");
  try {
    await bundler.executeActions.staticCall(sixActions, true, ZERO, { value: ethers.parseEther("0.001") });
    console.log("FAILED: 6 user actions accepted, validation broken!");
  } catch (e: any) {
    if (e.message?.includes("Max 5")) {
      console.log("PASSED: 6 user actions correctly rejected with Max 5");
    } else {
      console.log("Rejected but different reason:", e.message?.slice(0, 300));
    }
  }

  console.log("\nTest done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});