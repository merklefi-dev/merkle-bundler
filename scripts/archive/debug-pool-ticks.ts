import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Debug pool ticks, wallet:", signer.address);

  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const NEW_POOL = ethers.getAddress("0x9f53E0AC9663807cF177b13feA5ceBa40c8f8621");
  const QUOTER = ethers.getAddress("0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B");
  const DEX_WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");

  const pool = new ethers.Contract(
    NEW_POOL,
    [
      "function ticks(int24) view returns (uint128 liquidityGross, int128 liquidityNet, uint256 feeGrowthOutside0X128, uint256 feeGrowthOutside1X128, int56 tickCumulativeOutside, uint160 secondsPerLiquidityOutsideX128, uint32 secondsOutside, bool initialized)",
      "function tickBitmap(int16) view returns (uint256)",
      "function liquidity() view returns (uint128)",
      "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)",
    ],
    signer
  );

  console.log("Pool tick:", (await pool.slot0()).tick.toString());
  console.log("Pool liquidity:", (await pool.liquidity()).toString());

  for (const t of [68000, 69000, 70000]) {
    try {
      const tickData = await pool.ticks(t);
      console.log(`Tick ${t}: liquidityGross=${tickData[0].toString()}, liquidityNet=${tickData[1].toString()}, initialized=${tickData[7]}`);
    } catch (e: any) {
      console.log(`Tick ${t} FAILED:`, e.message?.slice(0, 200));
    }
  }
  // tickBitmap: word = tick / 256, untuk tick 68000-70000, word = 265-273
  for (const w of [265, 266, 269, 273]) {
    try {
      console.log(`tickBitmap word ${w}:`, (await pool.tickBitmap(w)).toString());
    } catch {}
  }

  // Cek WETH DEX vs WETH kita: balance & decimals
  for (const [name, addr] of [["WETH kita", WETH], ["WETH DEX", DEX_WETH], ["MRKL", MRKL]] as [string, string][]) {
    const tok = new ethers.Contract(addr, ["function balanceOf(address) view returns (uint256)", "function decimals() view returns (uint8)", "function symbol() view returns (string)", "function totalSupply() view returns (uint256)"], signer);
    try {
      console.log(`${name} ${addr}: symbol=${await tok.symbol()}, decimals=${await tok.decimals()}, myBal=${ethers.formatEther(await tok.balanceOf(signer.address))}, totalSupply=${ethers.formatEther(await tok.totalSupply())}`);
    } catch (e: any) {
      console.log(`${name} FAILED:`, e.message?.slice(0, 200));
    }
  }

  // Quoter amount super kecil, biar gak kehabisan likuiditas
  const quoter = new ethers.Contract(
    QUOTER,
    ["function quoteExactInputSingle(address tokenIn, address tokenOut, uint24 fee, uint256 amountIn, uint160 sqrtPriceLimitX96) returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)"],
    signer
  );
  for (const amt of ["0.000001", "0.001", "0.1"]) {
    console.log(`\n--- Quoter ${amt} MRKL -> WETH ---`);
    try {
      const q = await quoter.quoteExactInputSingle.staticCall(MRKL, WETH, 10000, ethers.parseEther(amt), 0);
      console.log(`PASSED: out=${ethers.formatEther(q[0])} WETH`);
    } catch (e: any) {
      console.log(`FAILED:`, e.message?.slice(0, 300));
    }
  }

  console.log("\nDebug ticks done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});