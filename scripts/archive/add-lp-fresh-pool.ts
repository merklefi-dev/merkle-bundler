import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Add LP to fresh pool, wallet:", signer.address);

  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");

  const poolSaved = JSON.parse(fs.readFileSync("deployed-pool-fresh.json", "utf8"));
  const NEW_POOL = ethers.getAddress(poolSaved.pool);
  const FEE = 10000;

  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter);

  console.log("Fresh pool:", NEW_POOL);
  console.log("Fee:", FEE);
  console.log("Adapter:", ADAPTER);

  // Range baru: 63060 - 75120, nge-cover tick 69081, spacing 60, jauh dari MAX_TICK
  const tickLower = 63060;
  const tickUpper = 75120;
  console.log("LP range:", tickLower, "to", tickUpper, "covers tick 69081");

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
  const adapter = new ethers.Contract(
    ADAPTER,
    ["function addLiquidity(address tokenA, address tokenB, uint256 amountA, uint256 amountB, uint256 minA, uint256 minB, uint256 deadline, bytes data) returns (uint256, uint256, uint256)", "function lastMintedTokenId() view returns (uint256)"],
    signer
  );

  console.log("MRKL balance:", ethers.formatEther(await mrkl.balanceOf(signer.address)));
  console.log("WETH balance:", ethers.formatEther(await weth.balanceOf(signer.address)));
  console.log("ETH balance:", ethers.formatEther(await ethers.provider.getBalance(signer.address)));

  // Wrap 0.01 ETH jadi WETH kalo kurang
  if ((await weth.balanceOf(signer.address)) < ethers.parseEther("0.01")) {
    console.log("Wrapping 0.01 ETH to WETH...");
    await (await weth.deposit({ value: ethers.parseEther("0.01") })).wait();
    console.log("WETH after wrap:", ethers.formatEther(await weth.balanceOf(signer.address)));
  }

  const wethAmount = ethers.parseEther("0.01");
  const mrklAmount = ethers.parseEther("100");
  console.log(`\nApproving Adapter for ${ethers.formatEther(wethAmount)} WETH + ${ethers.formatEther(mrklAmount)} MRKL...`);
  await (await weth.approve(ADAPTER, wethAmount)).wait();
  await (await mrkl.approve(ADAPTER, mrklAmount)).wait();
  console.log("Approve done");

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  // PENTING: fee 10000, biar adapter pake pool baru, bukan pool lama fee 3000
  const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [FEE, tickLower, tickUpper]);

  console.log("Adding liquidity...");
  const tx = await adapter.addLiquidity(WETH, MRKL, wethAmount, mrklAmount, 0, 0, deadline, lpData);
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt.status);
  console.log("New NFT tokenId:", (await adapter.lastMintedTokenId()).toString());

  // Cek pool baru
  const pool = new ethers.Contract(
    NEW_POOL,
    ["function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)", "function liquidity() view returns (uint128)"],
    signer
  );
  const slot0 = await pool.slot0();
  console.log("\nFresh pool liquidity:", (await pool.liquidity()).toString());
  console.log("Fresh pool tick:", slot0.tick.toString());
  console.log("Add LP done, pool should be alive now");

  // Test swap kecil, harusnya udah PASSED sekarang
  console.log("\n--- Test SWAP 1 MRKL -> WETH on fresh pool ---");
  const adapterSwap = new ethers.Contract(
    ADAPTER,
    ["function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minOut, uint256 deadline, bytes data) returns (uint256)"],
    signer
  );
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [FEE]);
  await (await mrkl.approve(ADAPTER, ethers.parseEther("1"))).wait();
  try {
    const out = await adapterSwap.swap.staticCall(MRKL, WETH, ethers.parseEther("1"), 0, deadline, swapData);
    console.log("PASSED: 1 MRKL ->", ethers.formatEther(out), "WETH, SWAP works on fresh pool!");
  } catch (e: any) {
    console.log("FAILED: SWAP still fails");
    console.log("Reason:", e.message?.slice(0, 300));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});