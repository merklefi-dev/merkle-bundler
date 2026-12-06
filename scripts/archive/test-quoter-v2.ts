import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Test QuoterV2 + Router with correct limits, wallet:", signer.address);

  const DEX_WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const NEW_POOL = ethers.getAddress("0xFf56dc9BB3D75946142f16f3a9658dA1E41c1619");
  const QUOTER_V2 = ethers.getAddress("0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B");
  const ROUTER = ethers.getAddress("0x101F443B4d1b059569D643917553c771E1b9663E");

  const pool = new ethers.Contract(
    NEW_POOL,
    ["function token0() view returns (address)", "function token1() view returns (address)", "function liquidity() view returns (uint128)"],
    signer
  );
  console.log("token0:", await pool.token0());
  console.log("token1:", await pool.token1());
  console.log("liquidity:", (await pool.liquidity()).toString());

  // QuoterV2 ABI yang bener
  const quoter = new ethers.Contract(
    QUOTER_V2,
    ["function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96)) returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)"],
    signer
  );

  console.log("\n--- QuoterV2 1 MRKL -> DEX WETH, fee 10000, limit 0 (token0->token1) ---");
  try {
    const q = await quoter.quoteExactInputSingle.staticCall({
      tokenIn: MRKL,
      tokenOut: DEX_WETH,
      amountIn: ethers.parseEther("1"),
      fee: 10000,
      sqrtPriceLimitX96: 0,
    });
    console.log("PASSED: out =", ethers.formatEther(q[0]), "WETH");
  } catch (e: any) {
    console.log("FAILED:", e.message?.slice(0, 300));
  }

  const MAX_SQRT = (BigInt(2) ** BigInt(160)) - BigInt(1);
  console.log("\n--- QuoterV2 0.01 DEX WETH -> MRKL, fee 10000, limit MAX (token1->token0) ---");
  try {
    const q = await quoter.quoteExactInputSingle.staticCall({
      tokenIn: DEX_WETH,
      tokenOut: MRKL,
      amountIn: ethers.parseEther("0.01"),
      fee: 10000,
      sqrtPriceLimitX96: MAX_SQRT,
    });
    console.log("PASSED: out =", ethers.formatEther(q[0]), "MRKL");
  } catch (e: any) {
    console.log("FAILED:", e.message?.slice(0, 300));
  }

  console.log("\n--- Router 1 MRKL -> DEX WETH, limit 0 ---");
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
      fee: 10000,
      recipient: signer.address,
      deadline,
      amountIn: ethers.parseEther("1"),
      amountOutMinimum: 0,
      sqrtPriceLimitX96: 0,
    });
    console.log("PASSED: Router out =", ethers.formatEther(out), "WETH");
    console.log("Ini bukti pool + router BISA swap MRKL->WETH kalo limit-nya bener");
  } catch (e: any) {
    console.log("FAILED:", e.message?.slice(0, 400));
    console.log("Kalo ini masih FAILED, berarti adapter-nya yang harus di-fix limit-nya");
  }

  console.log("\nTest quoterV2 done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});