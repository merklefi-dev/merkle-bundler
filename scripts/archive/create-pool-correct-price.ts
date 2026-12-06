import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Create pool CORRECT price, wallet:", signer.address);

  const DEX_WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const FACTORY = ethers.getAddress("0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e");
  const POSITION_MANAGER = ethers.getAddress("0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65");
  const FEE = 3000;

  const weth = new ethers.Contract(
    DEX_WETH,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  console.log("DEX WETH bal:", ethers.formatEther(await weth.balanceOf(signer.address)));
  console.log("MRKL bal:", ethers.formatEther(await mrkl.balanceOf(signer.address)));

  const factory = new ethers.Contract(
    FACTORY,
    ["function getPool(address, address, uint24) view returns (address)", "function createPool(address, address, uint24) returns (address)"],
    signer
  );
  let poolAddr = await factory.getPool(DEX_WETH, MRKL, FEE);
  console.log("Existing pool fee 3000:", poolAddr);
  if (poolAddr === ethers.ZeroAddress) {
    const tx = await factory.createPool(DEX_WETH, MRKL, FEE);
    await tx.wait();
    console.log("Create pool tx:", tx.hash);
    poolAddr = await factory.getPool(DEX_WETH, MRKL, FEE);
  }
  console.log("Pool:", poolAddr);

  const pool = new ethers.Contract(
    poolAddr,
    ["function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)", "function initialize(uint160)"],
    signer
  );
  const s0 = await pool.slot0();
  console.log("sqrtPriceX96 before:", s0.sqrtPriceX96.toString(), "tick:", s0.tick.toString());
  if (s0.sqrtPriceX96.toString() === "0") {
    // CORRECT: 1 WETH = 1000 MRKL, token0=MRKL, token1=WETH
    // token1/token0 = 0.001, sqrt = sqrt(0.001)*2^96 = 2505414483750479251915866636
    const CORRECT_SQRT = BigInt("2505414483750479251915866636");
    console.log("Initializing with CORRECT sqrtPrice:", CORRECT_SQRT.toString());
    const initTx = await pool.initialize(CORRECT_SQRT);
    await initTx.wait();
    console.log("Initialized");
    const s1 = await pool.slot0();
    console.log("sqrtPriceX96 after:", s1.sqrtPriceX96.toString(), "tick:", s1.tick.toString());
    // tick harusnya sekitar -69081 (negatif, karena harga < 1), bukan +69081
  }

  // Mint LP: range harus di sekitar tick baru (-69081), pake -70000 sampai -68000
  // tickSpacing fee 3000 = 60, jadi -70000 dan -68000 bukan kelipatan 60, pake -69960 sampai -68040? 
  // -69960 / 60 = -1166 pas, -68040 / 60 = -1134 pas
  const pm = new ethers.Contract(
    POSITION_MANAGER,
    ["function mint((address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, address recipient, uint256 deadline)) returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)"],
    signer
  );
  await (await weth.approve(POSITION_MANAGER, ethers.parseEther("0.01"))).wait();
  await (await mrkl.approve(POSITION_MANAGER, ethers.parseEther("10"))).wait();
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const token0 = DEX_WETH.toLowerCase() < MRKL.toLowerCase() ? DEX_WETH : MRKL;
  const token1 = token0 === DEX_WETH ? MRKL : DEX_WETH;
  const amount0Desired = token0 === DEX_WETH ? ethers.parseEther("0.01") : ethers.parseEther("10");
  const amount1Desired = token1 === DEX_WETH ? ethers.parseEther("0.01") : ethers.parseEther("10");
  console.log("\nMinting LP fee 3000, range -69960 to -68040, token0:", token0);
  try {
    const mintTx = await pm.mint({
      token0,
      token1,
      fee: FEE,
      tickLower: -69960,
      tickUpper: -68040,
      amount0Desired,
      amount1Desired,
      amount0Min: 0,
      amount1Min: 0,
      recipient: signer.address,
      deadline,
    });
    const rc = await mintTx.wait();
    console.log("Mint tx:", mintTx.hash, "status:", rc.status);
  } catch (e: any) {
    console.log("Mint FAILED:", e.message?.slice(0, 500));
    return;
  }

  const pool2 = new ethers.Contract(
    poolAddr,
    ["function liquidity() view returns (uint128)", "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)"],
    signer
  );
  console.log("Pool liquidity:", (await pool2.liquidity()).toString());
  console.log("Pool tick:", (await pool2.slot0()).tick.toString());
  console.log("SAVE: POOL fee 3000 =", poolAddr, "FEE=3000 RANGE=-69960 to -68040");
  console.log("Done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});