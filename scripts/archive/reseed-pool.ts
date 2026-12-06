import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Add LP to fresh pool, wallet:", signer.address);

  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const NEW_POOL = ethers.getAddress("0x9f53E0AC9663807cF177b13feA5ceBa40c8f8621");

  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter);
  console.log("Fresh pool:", NEW_POOL);
  console.log("Adapter:", ADAPTER);

  const FEE = 10000;
  // FIX: tickSpacing pool baru = 200, jadi range harus kelipatan 200
  // 68000 / 200 = 340, 70000 / 200 = 350, cover tick 69081
  const tickLower = 68000;
  const tickUpper = 70000;
  console.log("Fee:", FEE, "Range:", tickLower, "to", tickUpper, "spacing 200");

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

  if ((await weth.balanceOf(signer.address)) < ethers.parseEther("0.01")) {
    console.log("Wrapping 0.01 ETH...");
    await (await weth.deposit({ value: ethers.parseEther("0.01") })).wait();
  }

  const wethAmount = ethers.parseEther("0.01");
  const mrklAmount = ethers.parseEther("10");
  console.log(`Approving Adapter for ${ethers.formatEther(wethAmount)} WETH + ${ethers.formatEther(mrklAmount)} MRKL (rasio pas 1:1000)...`);
  await (await weth.approve(ADAPTER, wethAmount)).wait();
  await (await mrkl.approve(ADAPTER, mrklAmount)).wait();
  console.log("Approve done");

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [FEE, tickLower, tickUpper]);

  console.log("Adding liquidity...");
  const tx = await adapter.addLiquidity(WETH, MRKL, wethAmount, mrklAmount, 0, 0, deadline, lpData);
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt.status);
  console.log("New NFT tokenId:", (await adapter.lastMintedTokenId()).toString());

  const pool = new ethers.Contract(
    NEW_POOL,
    ["function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)", "function liquidity() view returns (uint128)"],
    signer
  );
  console.log("Fresh pool liquidity:", (await pool.liquidity()).toString());
  console.log("Fresh pool tick:", (await pool.slot0()).tick.toString());
  console.log("Add LP done!");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});