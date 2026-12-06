import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Check WETH/MRKL pool, wallet:", signer.address);

  const POOL = ethers.getAddress("0x9e3c1f2cf2810e615c307e7c19fed88b1cd23b97");
  const pool = new ethers.Contract(
    POOL,
    [
      "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)",
      "function liquidity() view returns (uint128)",
      "function token0() view returns (address)",
      "function token1() view returns (address)",
      "function tickSpacing() view returns (int24)",
    ],
    signer
  );

  const slot0 = await pool.slot0();
  const liq = await pool.liquidity();
  console.log("Pool:", POOL);
  console.log("token0:", await pool.token0());
  console.log("token1:", await pool.token1());
  console.log("tickSpacing:", (await pool.tickSpacing()).toString());
  console.log("Current tick:", slot0.tick.toString());
  console.log("Current sqrtPriceX96:", slot0.sqrtPriceX96.toString());
  console.log("Liquidity:", liq.toString());
  console.log("Our LP range was: 63060 to 75120");
  console.log("Is tick inside our range?", Number(slot0.tick) >= 63060 && Number(slot0.tick) <= 75120 ? "YES" : "NO - OUT OF RANGE, that's why SPL");
  console.log("Is liquidity 0?", liq.toString() === "0" ? "YES - Pool has no liquidity, SWAP impossible" : "NO");

  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter);
  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");

  const mrkl = new ethers.Contract(
    MRKL,
    ["function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const adapter = new ethers.Contract(
    ADAPTER,
    ["function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256 deadline, bytes data) returns (uint256)"],
    signer
  );
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [3000]);

  for (const amt of ["1", "5", "10"]) {
    console.log(`\n--- Try direct SWAP ${amt} MRKL -> WETH ---`);
    await (await mrkl.approve(ADAPTER, ethers.parseEther(amt))).wait();
    try {
      const out = await adapter.swap.staticCall(MRKL, WETH, ethers.parseEther(amt), 0, deadline, swapData);
      console.log(`PASSED: ${amt} MRKL -> ${ethers.formatEther(out)} WETH`);
    } catch (e: any) {
      console.log(`FAILED: ${amt} MRKL, reason:`, e.message?.slice(0, 200));
    }
  }

  console.log("\nCheck done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});