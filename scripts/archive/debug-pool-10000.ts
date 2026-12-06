import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Debug pool, wallet:", signer.address);

  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const NEW_POOL = ethers.getAddress("0x9f53E0AC9663807cF177b13feA5ceBa40c8f8621");
  const FACTORY = ethers.getAddress("0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e");
  const ROUTER = ethers.getAddress("0x101F443B4d1b059569D643917553c771E1b9663E");
  const QUOTER = ethers.getAddress("0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B");

  const pool = new ethers.Contract(
    NEW_POOL,
    [
      "function token0() view returns (address)",
      "function token1() view returns (address)",
      "function fee() view returns (uint24)",
      "function tickSpacing() view returns (int24)",
      "function liquidity() view returns (uint128)",
      "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)",
      "function factory() view returns (address)",
    ],
    signer
  );

  console.log("Pool:", NEW_POOL);
  console.log("token0:", await pool.token0());
  console.log("token1:", await pool.token1());
  console.log("WETH:", WETH);
  console.log("MRKL:", MRKL);
  console.log("fee:", (await pool.fee()).toString());
  console.log("tickSpacing:", (await pool.tickSpacing()).toString());
  console.log("liquidity:", (await pool.liquidity()).toString());
  const s0 = await pool.slot0();
  console.log("sqrtPriceX96:", s0.sqrtPriceX96.toString());
  console.log("tick:", s0.tick.toString());
  console.log("unlocked:", s0.unlocked);
  console.log("factory from pool:", await pool.factory());
  console.log("factory we use:", FACTORY);

  const factory = new ethers.Contract(
    FACTORY,
    ["function getPool(address tokenA, address tokenB, uint24 fee) view returns (address)"],
    signer
  );
  console.log("factory.getPool(WETH, MRKL, 10000):", await factory.getPool(WETH, MRKL, 10000));
  console.log("factory.getPool(MRKL, WETH, 10000):", await factory.getPool(MRKL, WETH, 10000));

  // Cek Quoter, ini yang paling jujur: kalo Quoter gagal, pool emang gak bisa swap
  const quoter = new ethers.Contract(
    QUOTER,
    ["function quoteExactInputSingle(address tokenIn, address tokenOut, uint24 fee, uint256 amountIn, uint160 sqrtPriceLimitX96) returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)"],
    signer
  );
  console.log("\n--- Quoter 1 MRKL -> WETH fee 10000 ---");
  try {
    const q = await quoter.quoteExactInputSingle.staticCall(MRKL, WETH, 10000, ethers.parseEther("1"), 0);
    console.log("Quoter PASSED, out:", ethers.formatEther(q[0]), "WETH");
  } catch (e: any) {
    console.log("Quoter FAILED:", e.message?.slice(0, 500));
  }

  console.log("\n--- Quoter 1 WETH -> MRKL fee 10000 (arah sebaliknya) ---");
  try {
    const q = await quoter.quoteExactInputSingle.staticCall(WETH, MRKL, 10000, ethers.parseEther("0.01"), 0);
    console.log("Quoter PASSED reverse, out:", ethers.formatEther(q[0]), "MRKL");
  } catch (e: any) {
    console.log("Quoter FAILED reverse:", e.message?.slice(0, 500));
  }

  console.log("\n--- Direct Router WETH -> MRKL 0.01, fee 10000 ---");
  const router = new ethers.Contract(
    ROUTER,
    ["function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) returns (uint256)"],
    signer
  );
  const weth = new ethers.Contract(WETH, ["function approve(address spender, uint256 amount) returns (bool)"], signer);
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  await (await weth.approve(ROUTER, ethers.parseEther("0.01"))).wait();
  try {
    const out = await router.exactInputSingle.staticCall({
      tokenIn: WETH,
      tokenOut: MRKL,
      fee: 10000,
      recipient: signer.address,
      deadline,
      amountIn: ethers.parseEther("0.01"),
      amountOutMinimum: 0,
      sqrtPriceLimitX96: 0,
    });
    console.log("Router reverse PASSED, out:", ethers.formatEther(out), "MRKL");
  } catch (e: any) {
    console.log("Router reverse FAILED:", e.message?.slice(0, 500));
  }

  console.log("\nDebug pool done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});