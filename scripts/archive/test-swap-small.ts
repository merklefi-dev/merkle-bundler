import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Test swap small amounts, wallet:", signer.address);

  const DEX_WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const QUOTER_V2 = ethers.getAddress("0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B");
  const ROUTER = ethers.getAddress("0x101F443B4d1b059569D643917553c771E1b9663E");

  const MIN_SQRT = BigInt("4295128739");
  const MAX_SQRT = BigInt("1461446703485210103287273052203988822378723970342");

  const quoter = new ethers.Contract(
    QUOTER_V2,
    ["function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96)) returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)"],
    signer
  );

  for (const amt of ["0.01", "0.1", "0.5"]) {
    console.log(`\n--- QuoterV2 ${amt} MRKL -> WETH ---`);
    try {
      const q = await quoter.quoteExactInputSingle.staticCall({
        tokenIn: MRKL,
        tokenOut: DEX_WETH,
        amountIn: ethers.parseEther(amt),
        fee: 10000,
        sqrtPriceLimitX96: 0,
      });
      console.log(`PASSED: out = ${ethers.formatEther(q[0])} WETH`);
    } catch (e: any) {
      console.log(`FAILED:`, e.message?.slice(0, 200));
    }
  }

  console.log("\n--- QuoterV2 0.001 WETH -> MRKL, limit MAX_SQRT bener ---");
  try {
    const q = await quoter.quoteExactInputSingle.staticCall({
      tokenIn: DEX_WETH,
      tokenOut: MRKL,
      amountIn: ethers.parseEther("0.001"),
      fee: 10000,
      sqrtPriceLimitX96: MAX_SQRT,
    });
    console.log("PASSED: out =", ethers.formatEther(q[0]), "MRKL");
  } catch (e: any) {
    console.log("FAILED:", e.message?.slice(0, 200));
  }

  console.log("\n--- Router 0.1 MRKL -> WETH, amount kecil ---");
  const mrkl = new ethers.Contract(MRKL, ["function approve(address spender, uint256 amount) returns (bool)", "function balanceOf(address) view returns (uint256)"], signer);
  const weth = new ethers.Contract(DEX_WETH, ["function balanceOf(address) view returns (uint256)"], signer);
  const router = new ethers.Contract(
    ROUTER,
    ["function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) returns (uint256)"],
    signer
  );
  await (await mrkl.approve(ROUTER, ethers.parseEther("0.1"))).wait();
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const wethBefore = await weth.balanceOf(signer.address);
  try {
    const out = await router.exactInputSingle.staticCall({
      tokenIn: MRKL,
      tokenOut: DEX_WETH,
      fee: 10000,
      recipient: signer.address,
      deadline,
      amountIn: ethers.parseEther("0.1"),
      amountOutMinimum: 0,
      sqrtPriceLimitX96: 0,
    });
    console.log("PASSED: Router out =", ethers.formatEther(out), "WETH, WETH before =", ethers.formatEther(wethBefore));
    console.log("Pool BISA swap, tinggal adapter-nya yang harus pake amount kecil + limit bener");
  } catch (e: any) {
    console.log("FAILED:", e.message?.slice(0, 400));
  }

  console.log("\nTest small done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});