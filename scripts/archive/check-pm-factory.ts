import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Check PM vs Factory, wallet:", signer.address);

  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const NEW_POOL = ethers.getAddress("0x9f53E0AC9663807cF177b13feA5ceBa40c8f8621");
  const FACTORY_USED = ethers.getAddress("0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e");
  const PM_OLD = ethers.getAddress("0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65");
  const PM_UNI = ethers.getAddress("0xC36442b4a4522E871399CD717aBDD847Ab11FE88");

  // 1. Cek pool baru itu dari factory mana, fee + spacing-nya berapa
  const pool = new ethers.Contract(
    NEW_POOL,
    ["function factory() view returns (address)", "function fee() view returns (uint24)", "function tickSpacing() view returns (int24)", "function token0() view returns (address)", "function token1() view returns (address)", "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)"],
    signer
  );
  try {
    console.log("\nPool factory():", await pool.factory());
  } catch (e: any) {
    console.log("\nPool factory() failed:", e.message?.slice(0, 200));
  }
  console.log("Pool fee:", (await pool.fee()).toString());
  console.log("Pool tickSpacing:", (await pool.tickSpacing()).toString());
  console.log("Pool token0:", await pool.token0());
  console.log("Pool token1:", await pool.token1());
  console.log("Pool tick:", (await pool.slot0()).tick.toString());

  // 2. Cek Factory yang dipake bikin pool, pool-nya bener gak
  const factory = new ethers.Contract(
    FACTORY_USED,
    ["function getPool(address tokenA, address tokenB, uint24 fee) view returns (address)", "function owner() view returns (address)"],
    signer
  );
  console.log("\nFactory used:", FACTORY_USED);
  console.log("Factory getPool WETH/MRKL fee 10000:", await factory.getPool(WETH, MRKL, 10000));
  console.log("Should be:", NEW_POOL);
  try {
    console.log("Factory owner:", await factory.owner());
  } catch { console.log("Factory owner: no owner()"); }

  // 3. Cek PM lama, factory-nya apa
  const pmOld = new ethers.Contract(
    PM_OLD,
    ["function factory() view returns (address)", "function WETH9() view returns (address)", "function owner() view returns (address)"],
    signer
  );
  console.log("\nPM old:", PM_OLD);
  try {
    console.log("PM old factory():", await pmOld.factory());
  } catch (e: any) {
    console.log("PM old factory() failed:", e.message?.slice(0, 200));
  }
  try {
    console.log("PM old WETH9():", await pmOld.WETH9());
  } catch (e: any) {
    console.log("PM old WETH9() failed:", e.message?.slice(0, 200));
  }

  // 4. Cek PM Uniswap resmi, factory-nya apa
  const pmUni = new ethers.Contract(
    PM_UNI,
    ["function factory() view returns (address)", "function WETH9() view returns (address)"],
    signer
  );
  console.log("\nPM Uniswap:", PM_UNI);
  try {
    console.log("PM Uni factory():", await pmUni.factory());
  } catch (e: any) {
    console.log("PM Uni factory() failed:", e.message?.slice(0, 200));
  }
  try {
    console.log("PM Uni WETH9():", await pmUni.WETH9());
  } catch (e: any) {
    console.log("PM Uni WETH9() failed:", e.message?.slice(0, 200));
  }

  console.log("\nDone. Kalo PM old factory() != 0x248AB..., berarti PM-nya salah, harus ganti PM yang factory-nya 0x248AB...");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});