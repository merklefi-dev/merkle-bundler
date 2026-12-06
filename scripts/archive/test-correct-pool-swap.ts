import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Test correct pool swap, wallet:", signer.address);

  const DEX_WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const POOL = ethers.getAddress("0x0D652f9f9964DcC56836f89948855c89bA8669c4");
  const QUOTER_V2 = ethers.getAddress("0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B");
  const ROUTER = ethers.getAddress("0x101F443B4d1b059569D643917553c771E1b9663E");
  const FEE = 3000;

  const pool = new ethers.Contract(
    POOL,
    ["function liquidity() view returns (uint128)", "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)"],
    signer
  );
  console.log("Pool:", POOL);
  console.log("Liquidity:", (await pool.liquidity()).toString());
  console.log("Tick:", (await pool.slot0()).tick.toString());

  const quoter = new ethers.Contract(
    QUOTER_V2,
    ["function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96)) returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)"],
    signer
  );

  for (const amt of ["0.1", "1", "5"]) {
    console.log(`\n--- QuoterV2 ${amt} MRKL -> WETH fee 3000 ---`);
    try {
      const q = await quoter.quoteExactInputSingle.staticCall({
        tokenIn: MRKL,
        tokenOut: DEX_WETH,
        amountIn: ethers.parseEther(amt),
        fee: FEE,
        sqrtPriceLimitX96: 0,
      });
      console.log(`PASSED: out = ${ethers.formatEther(q[0])} WETH (harusnya ~${Number(amt) / 1000} WETH)`);
    } catch (e: any) {
      console.log("FAILED:", e.message?.slice(0, 200));
    }
  }

  console.log("\n--- Router 1 MRKL -> WETH ---");
  const mrkl = new ethers.Contract(MRKL, ["function approve(address spender, uint256 amount) returns (bool)"], signer);
  const router = new ethers.Contract(
    ROUTER,
    ["function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) returns (uint256)"],
    signer
  );
  await (await mrkl.approve(ROUTER, ethers.parseEther("1"))).wait();
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  try {
    const out = await router.exactInputSingle.staticCall({
      tokenIn: MRKL,
      tokenOut: DEX_WETH,
      fee: FEE,
      recipient: signer.address,
      deadline,
      amountIn: ethers.parseEther("1"),
      amountOutMinimum: 0,
      sqrtPriceLimitX96: 0,
    });
    console.log("PASSED: Router out =", ethers.formatEther(out), "WETH");
  } catch (e: any) {
    console.log("FAILED:", e.message?.slice(0, 300));
  }

  console.log("\nTest correct pool done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});