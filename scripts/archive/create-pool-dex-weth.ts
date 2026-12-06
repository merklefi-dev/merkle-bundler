import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Create pool with DEX WETH, wallet:", signer.address);

  const DEX_WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const FACTORY = ethers.getAddress("0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e");
  const POSITION_MANAGER = ethers.getAddress("0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65");
  const FEE = 10000;

  const weth = new ethers.Contract(
    DEX_WETH,
    ["function balanceOf(address) view returns (uint256)", "function deposit() payable", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );

  console.log("DEX WETH bal before:", ethers.formatEther(await weth.balanceOf(signer.address)));
  console.log("MRKL bal before:", ethers.formatEther(await mrkl.balanceOf(signer.address)));

  // 1. Wrap 0.05 ETH -> DEX WETH
  console.log("\nWrapping 0.05 ETH -> DEX WETH...");
  const wrapTx = await weth.deposit({ value: ethers.parseEther("0.05") });
  await wrapTx.wait();
  console.log("DEX WETH bal after wrap:", ethers.formatEther(await weth.balanceOf(signer.address)));

  // 2. Cek pool udah ada atau belum
  const factory = new ethers.Contract(
    FACTORY,
    ["function getPool(address, address, uint24) view returns (address)", "function createPool(address, address, uint24) returns (address)"],
    signer
  );
  let poolAddr = await factory.getPool(DEX_WETH, MRKL, FEE);
  console.log("\nExisting pool DEX_WETH/MRKL fee 10000:", poolAddr);
  if (poolAddr === ethers.ZeroAddress) {
    console.log("Creating pool...");
    const tx = await factory.createPool(DEX_WETH, MRKL, FEE);
    const rc = await tx.wait();
    console.log("Create pool tx:", tx.hash, "status:", rc.status);
    poolAddr = await factory.getPool(DEX_WETH, MRKL, FEE);
    console.log("New pool:", poolAddr);
  } else {
    console.log("Pool udah ada, pake yang ini");
  }

  // 3. Initialize pool di harga 1 WETH = 1000 MRKL, sqrtPrice = sqrt(1000) * 2^96
  const pool = new ethers.Contract(
    poolAddr,
    ["function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)", "function initialize(uint160)"],
    signer
  );
  try {
    const s0 = await pool.slot0();
    console.log("Pool tick:", s0.tick.toString(), "sqrtPriceX96:", s0.sqrtPriceX96.toString());
    if (s0.sqrtPriceX96.toString() === "0") {
      console.log("Initializing pool at 1 WETH = 1000 MRKL...");
      // sqrt(1000) * 2^96 = 31.6227766 * 79228162514264337593543950336
      const sqrtPrice = BigInt("2505414483750479251915866636288");
      const initTx = await pool.initialize(sqrtPrice);
      await initTx.wait();
      console.log("Initialized");
    }
  } catch (e: any) {
    console.log("slot0 / initialize check:", e.message?.slice(0, 300));
  }

  // 4. Mint LP 0.01 DEX WETH + 10 MRKL, range 68000-70000
  const pm = new ethers.Contract(
    POSITION_MANAGER,
    ["function mint((address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, address recipient, uint256 deadline)) returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)"],
    signer
  );
  await (await weth.approve(POSITION_MANAGER, ethers.parseEther("0.01"))).wait();
  await (await mrkl.approve(POSITION_MANAGER, ethers.parseEther("10"))).wait();
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  // token0 = DEX_WETH (0x98... < 0x92...? cek: 0x98 > 0x92, jadi token0 = MRKL, token1 = DEX_WETH)
  // Urutan di mint harus token0 < token1 secara address
  const token0 = DEX_WETH.toLowerCase() < MRKL.toLowerCase() ? DEX_WETH : MRKL;
  const token1 = token0 === DEX_WETH ? MRKL : DEX_WETH;
  const amount0Desired = token0 === DEX_WETH ? ethers.parseEther("0.01") : ethers.parseEther("10");
  const amount1Desired = token1 === DEX_WETH ? ethers.parseEther("0.01") : ethers.parseEther("10");
  console.log("\nMinting LP: token0:", token0, "token1:", token1);
  console.log("amount0Desired:", ethers.formatEther(amount0Desired), "amount1Desired:", ethers.formatEther(amount1Desired));
  try {
    const mintTx = await pm.mint({
      token0,
      token1,
      fee: FEE,
      tickLower: 68000,
      tickUpper: 70000,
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
  console.log("Pool liquidity after mint:", (await pool2.liquidity()).toString());
  console.log("Pool tick after mint:", (await pool2.slot0()).tick.toString());
  console.log("New pool:", poolAddr);
  console.log("SAVE THIS: DEX_WETH =", DEX_WETH, "POOL =", poolAddr);
  console.log("Done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});