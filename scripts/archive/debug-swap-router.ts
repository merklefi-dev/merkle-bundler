import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  const ROUTER = ethers.getAddress("0x101f443b4d1b059569d643917553c771e1b9663e");
  const POOL = ethers.getAddress("0x9e3c1f2cf2810e615c307e7c19fed88b1cd23b97");
  const WETH = ethers.getAddress("0x4c5ad485c18216aaf0d0a13dc1b1f1f76460503a");
  const MRKL = ethers.getAddress("0x9228f6a004e6262c1c6a750257e389a35f578f86");

  // 1. Check pool state
  const pool = new ethers.Contract(
    POOL,
    [
      "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)",
      "function liquidity() view returns (uint128)",
      "function token0() view returns (address)",
      "function token1() view returns (address)",
      "function fee() view returns (uint24)",
    ],
    signer
  );
  console.log("Pool token0:", await pool.token0());
  console.log("Pool token1:", await pool.token1());
  console.log("Pool fee:", await pool.fee());
  console.log("Pool liquidity:", (await pool.liquidity()).toString());
  const slot0 = await pool.slot0();
  console.log("Pool sqrtPriceX96:", slot0.sqrtPriceX96.toString());
  console.log("Pool tick:", slot0.tick.toString());
  console.log("Pool unlocked:", slot0.unlocked);

  // 2. Try Quoter
  const QUOTER = ethers.getAddress("0x2779a0cc1c3e0e44d2542ec3e79e3864ae93ef0b");
  const quoter = new ethers.Contract(
    QUOTER,
    ["function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96)) view returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)"],
    signer
  );
  console.log("\nTrying Quoter...");
  try {
    const q = await quoter.quoteExactInputSingle.staticCall({
      tokenIn: WETH,
      tokenOut: MRKL,
      amountIn: ethers.parseEther("0.002"),
      fee: 3000,
      sqrtPriceLimitX96: 0,
    });
    console.log("Quoter SUCCESS, amountOut:", q.amountOut.toString());
  } catch (e: any) {
    console.log("Quoter FAILED:", (e?.reason || e?.message || "").slice(0, 300));
  }

  // 3. Try Router direct
  const weth = new ethers.Contract(
    WETH,
    ["function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  await (await weth.approve(ROUTER, ethers.parseEther("0.002"))).wait();
  const router = new ethers.Contract(
    ROUTER,
    ["function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) returns (uint256 amountOut)"],
    signer
  );
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  console.log("\nTrying Router.exactInputSingle direct...");
  try {
    const tx = await router.exactInputSingle.staticCall({
      tokenIn: WETH,
      tokenOut: MRKL,
      fee: 3000,
      recipient: signer.address,
      deadline,
      amountIn: ethers.parseEther("0.002"),
      amountOutMinimum: 0,
      sqrtPriceLimitX96: 0,
    });
    console.log("Router staticCall SUCCESS, amountOut:", tx.toString());
  } catch (e: any) {
    console.log("Router FAILED:", (e?.reason || e?.message || "").slice(0, 500));
    console.log("Full error:", e);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});