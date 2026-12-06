import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Test router transfer, wallet:", signer.address);

  const DEX_WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const ROUTER = ethers.getAddress("0x101F443B4d1b059569D643917553c771E1b9663E");
  const TARGET = ethers.getAddress("0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426");
  const FEE = 3000;

  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)", "function allowance(address owner, address spender) view returns (uint256)", "function transfer(address to, uint256 amount) returns (bool)", "function transferFrom(address from, address to, uint256 amount) returns (bool)"],
    signer
  );

  console.log("MRKL bal:", ethers.formatEther(await mrkl.balanceOf(signer.address)));

  // Test 1: transfer biasa 0.1 MRKL ke TARGET
  console.log("\n--- Test 1: transfer 0.1 MRKL ke TARGET ---");
  try {
    const tx = await mrkl.transfer(TARGET, ethers.parseEther("0.1"));
    await tx.wait();
    console.log("PASSED: transfer works");
  } catch (e: any) {
    console.log("FAILED transfer:", e.message?.slice(0, 300));
  }

  // Test 2: approve + transferFrom 0.1 MRKL ke TARGET (simulasi yang dilakukan Router)
  console.log("\n--- Test 2: approve Router + transferFrom via signer ---");
  await (await mrkl.approve(ROUTER, ethers.parseEther("1"))).wait();
  console.log("Allowance Router:", ethers.formatEther(await mrkl.allowance(signer.address, ROUTER)));
  try {
    // transferFrom dari signer ke TARGET, dipanggil signer sendiri (bukan router, tapi cek logika token-nya)
    const tx = await mrkl.transferFrom(signer.address, TARGET, ethers.parseEther("0.1"));
    await tx.wait();
    console.log("PASSED: transferFrom works");
  } catch (e: any) {
    console.log("FAILED transferFrom:", e.message?.slice(0, 300));
  }

  // Test 3: Router exactInput pake path, bukan exactInputSingle
  console.log("\n--- Test 3: Router exactInput path 1 MRKL -> WETH ---");
  const router = new ethers.Contract(
    ROUTER,
    ["function exactInput((bytes path, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum)) returns (uint256)"],
    signer
  );
  await (await mrkl.approve(ROUTER, ethers.parseEther("1"))).wait();
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const path = ethers.solidityPacked(["address", "uint24", "address"], [MRKL, FEE, DEX_WETH]);
  try {
    const out = await router.exactInput.staticCall({
      path,
      recipient: signer.address,
      deadline,
      amountIn: ethers.parseEther("1"),
      amountOutMinimum: 0,
    });
    console.log("PASSED: exactInput out =", ethers.formatEther(out), "WETH");
  } catch (e: any) {
    console.log("FAILED exactInput:", e.message?.slice(0, 400));
  }

  // Test 4: Router exactInputSingle dengan sqrtPriceLimit = MIN, bukan 0
  console.log("\n--- Test 4: Router exactInputSingle limit = MIN_SQRT (4295128739) ---");
  const router2 = new ethers.Contract(
    ROUTER,
    ["function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) returns (uint256)"],
    signer
  );
  await (await mrkl.approve(ROUTER, ethers.parseEther("1"))).wait();
  try {
    const out = await router2.exactInputSingle.staticCall({
      tokenIn: MRKL,
      tokenOut: DEX_WETH,
      fee: FEE,
      recipient: signer.address,
      deadline,
      amountIn: ethers.parseEther("1"),
      amountOutMinimum: 0,
      sqrtPriceLimitX96: BigInt("4295128739"),
    });
    console.log("PASSED: exactInputSingle MIN limit out =", ethers.formatEther(out), "WETH");
  } catch (e: any) {
    console.log("FAILED exactInputSingle MIN:", e.message?.slice(0, 400));
  }

  console.log("\nTest router transfer done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});