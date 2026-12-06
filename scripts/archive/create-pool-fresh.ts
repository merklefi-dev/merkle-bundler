import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Create fresh pool, wallet:", signer.address);

  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const FACTORY = ethers.getAddress("0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e");

  const factory = new ethers.Contract(
    FACTORY,
    [
      "function getPool(address tokenA, address tokenB, uint24 fee) view returns (address)",
      "function createPool(address tokenA, address tokenB, uint24 fee) returns (address)",
    ],
    signer
  );

  // Pakai fee 10000 biar pool-nya baru, beda dari pool lama yang fee 3000
  const FEE = 10000;
  let newPool = await factory.getPool(WETH, MRKL, FEE);
  console.log("Existing pool fee 10000:", newPool);

  if (newPool === ethers.ZeroAddress) {
    console.log("Creating new pool fee 10000...");
    const tx = await factory.createPool(WETH, MRKL, FEE);
    console.log("Create tx:", tx.hash);
    await tx.wait();
    newPool = await factory.getPool(WETH, MRKL, FEE);
    console.log("New pool created:", newPool);
  } else {
    console.log("Pool fee 10000 already exists, reuse it");
  }

  // Harga awal: 1 WETH = 1000 MRKL
  // token0 = WETH, token1 = MRKL, price token1/token0 = 1000
  // sqrtPriceX96 = sqrt(1000) * 2^96
  const sqrtPriceX96 = BigInt(Math.floor(Math.sqrt(1000) * 2 ** 96));
  console.log("sqrtPriceX96:", sqrtPriceX96.toString());

  const pool = new ethers.Contract(
    newPool,
    [
      "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)",
      "function initialize(uint160 sqrtPriceX96)",
    ],
    signer
  );

  const slot0 = await pool.slot0();
  console.log("Pool tick before init:", slot0.tick.toString());
  console.log("Pool sqrtPrice before init:", slot0.sqrtPriceX96.toString());

  if (slot0.sqrtPriceX96.toString() === "0") {
    console.log("Initializing pool...");
    const tx = await pool.initialize(sqrtPriceX96);
    console.log("Init tx:", tx.hash);
    await tx.wait();
    const after = await pool.slot0();
    console.log("Pool tick after init:", after.tick.toString());
    console.log("Pool initialized!");
  } else {
    console.log("Pool already initialized, tick:", slot0.tick.toString());
  }

  fs.writeFileSync("deployed-pool-fresh.json", JSON.stringify({ pool: newPool, fee: FEE, price: "1 WETH = 1000 MRKL" }, null, 2));
  console.log("Saved to deployed-pool-fresh.json");
  console.log("New pool:", newPool);
  console.log("Next: add LP to this pool with fee 10000, range around new tick");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});