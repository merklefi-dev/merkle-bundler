import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Debug Add LP fresh pool, wallet:", signer.address);

  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const NEW_POOL = ethers.getAddress("0x9f53E0AC9663807cF177b13feA5ceBa40c8f8621");

  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter);
  console.log("Adapter:", ADAPTER);
  console.log("Fresh pool:", NEW_POOL);

  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const weth = new ethers.Contract(
    WETH,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)", "function deposit() payable"],
    signer
  );

  // Position Manager resmi, address yang bener
  const POSITION_MANAGER = ethers.getAddress("0xC36442b4a4522E871399CD717aBDD847Ab11FE88");
  console.log("Position Manager:", POSITION_MANAGER);

  console.log("WETH balance:", ethers.formatEther(await weth.balanceOf(signer.address)));
  console.log("MRKL balance:", ethers.formatEther(await mrkl.balanceOf(signer.address)));

  if ((await weth.balanceOf(signer.address)) < ethers.parseEther("0.01")) {
    console.log("Wrapping 0.01 ETH...");
    await (await weth.deposit({ value: ethers.parseEther("0.01") })).wait();
  }

  const wethAmount = ethers.parseEther("0.01");
  const mrklAmount = ethers.parseEther("100");
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const tickLower = 63060;
  const tickUpper = 75120;

  const adapter = new ethers.Contract(
    ADAPTER,
    ["function addLiquidity(address tokenA, address tokenB, uint256 amountA, uint256 amountB, uint256 minA, uint256 minB, uint256 deadline, bytes data) returns (uint256, uint256, uint256)"],
    signer
  );

  // Test 1: Adapter, WETH first, fee 10000
  console.log("\n--- Test 1: Adapter addLiquidity WETH,MRKL fee 10000 ---");
  await (await weth.approve(ADAPTER, wethAmount)).wait();
  await (await mrkl.approve(ADAPTER, mrklAmount)).wait();
  const lpData10000 = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [10000, tickLower, tickUpper]);
  try {
    await adapter.addLiquidity.staticCall(WETH, MRKL, wethAmount, mrklAmount, 0, 0, deadline, lpData10000);
    console.log("PASSED: Adapter WETH,MRKL fee 10000 works");
  } catch (e: any) {
    console.log("FAILED: Adapter WETH,MRKL fee 10000");
    console.log("Reason:", e.message?.slice(0, 400));
  }

  // Test 2: Adapter, MRKL first, fee 10000
  console.log("\n--- Test 2: Adapter addLiquidity MRKL,WETH fee 10000 ---");
  const lpData10000b = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [10000, tickLower, tickUpper]);
  try {
    await adapter.addLiquidity.staticCall(MRKL, WETH, mrklAmount, wethAmount, 0, 0, deadline, lpData10000b);
    console.log("PASSED: Adapter MRKL,WETH fee 10000 works");
  } catch (e: any) {
    console.log("FAILED: Adapter MRKL,WETH fee 10000");
    console.log("Reason:", e.message?.slice(0, 400));
  }

  // Test 3: Adapter, WETH first, fee 3000 - kalo ini PASSED, adapter hardcode fee 3000
  console.log("\n--- Test 3: Adapter addLiquidity WETH,MRKL fee 3000 (check if adapter hardcoded) ---");
  const lpData3000 = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [3000, tickLower, tickUpper]);
  try {
    await adapter.addLiquidity.staticCall(WETH, MRKL, wethAmount, mrklAmount, 0, 0, deadline, lpData3000);
    console.log("PASSED: Adapter fee 3000 works - adapter is hardcoded to 3000!");
  } catch (e: any) {
    console.log("FAILED: Adapter fee 3000");
    console.log("Reason:", e.message?.slice(0, 400));
  }

  // Test 4: Direct PositionManager, bypass adapter
  console.log("\n--- Test 4: Direct PositionManager mint, bypass adapter ---");
  const pm = new ethers.Contract(
    POSITION_MANAGER,
    ["function mint((address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, address recipient, uint256 deadline)) returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)"],
    signer
  );
  await (await weth.approve(POSITION_MANAGER, wethAmount)).wait();
  await (await mrkl.approve(POSITION_MANAGER, mrklAmount)).wait();
  try {
    const res = await pm.mint.staticCall({
      token0: WETH,
      token1: MRKL,
      fee: 10000,
      tickLower,
      tickUpper,
      amount0Desired: wethAmount,
      amount1Desired: mrklAmount,
      amount0Min: 0,
      amount1Min: 0,
      recipient: signer.address,
      deadline,
    });
    console.log("PASSED: Direct PositionManager mint works, liquidity:", res.liquidity.toString());
    console.log("So fresh pool is healthy, adapter is the problem");
  } catch (e: any) {
    console.log("FAILED: Direct PositionManager mint");
    console.log("Reason:", e.message?.slice(0, 500));
  }

  console.log("\nDebug done. Paste all 4 test results");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});