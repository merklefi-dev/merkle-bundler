import { ethers } from "ethers";

async function main() {
  const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
  const POSITION_MANAGER = "0x6b2937bde17889edcf8fbd8de31c3c2a70bc4d65";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH_B = "0x980b62da83eff3d4576c647993b0c1d7faf17c73";

  const PM_ABI = [
    "function positions(uint256 tokenId) external view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)",
    "function factory() external view returns (address)"
  ];
  const FACTORY_ABI = [
    "function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool)"
  ];
  const POOL_ABI = [
    "function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)"
  ];

  const ifacePM = new ethers.Interface(PM_ABI);
  const ifaceFactory = new ethers.Interface(FACTORY_ABI);
  const ifacePool = new ethers.Interface(POOL_ABI);

  async function ethCall(to, data) {
    const res = await fetch(RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to, data }, "latest"] })
    });
    const json = await res.json();
    if (json.error) throw new Error(json.error.message);
    return json.result;
  }

  function tickToSqrtPriceX96(tick) {
    const t = Number(tick);
    const price = Math.pow(1.0001, t);
    const sqrtPrice = Math.sqrt(price);
    const Q96 = Math.pow(2, 96);
    return BigInt(Math.floor(sqrtPrice * Q96));
  }

  function getAmountsForLiquidity(liquidity, sqrtCurrent, sqrtLower, sqrtUpper) {
    const Q96 = 2n ** 96n;
    let amount0 = 0n;
    let amount1 = 0n;
    if (sqrtCurrent <= sqrtLower) {
      amount0 = (liquidity * (sqrtUpper - sqrtLower) * Q96) / (sqrtUpper * sqrtLower);
      amount1 = 0n;
    } else if (sqrtCurrent >= sqrtUpper) {
      amount0 = 0n;
      amount1 = (liquidity * (sqrtUpper - sqrtLower)) / Q96;
    } else {
      amount0 = (liquidity * (sqrtUpper - sqrtCurrent) * Q96) / (sqrtUpper * sqrtCurrent);
      amount1 = (liquidity * (sqrtCurrent - sqrtLower)) / Q96;
    }
    return { amount0, amount1 };
  }

  const factoryData = await ethCall(POSITION_MANAGER, ifacePM.encodeFunctionData("factory", []));
  const [factory] = ifacePM.decodeFunctionResult("factory", factoryData);
  console.log("Factory:", factory);

  const ids = [4251n, 4250n];
  let totalWethB = 0n;
  let totalMrkl = 0n;

  for (const id of ids) {
    const posData = await ethCall(POSITION_MANAGER, ifacePM.encodeFunctionData("positions", [id]));
    const decoded = ifacePM.decodeFunctionResult("positions", posData);
    const token0 = decoded[2];
    const token1 = decoded[3];
    const fee = Number(decoded[4]);
    const tickLower = Number(decoded[5]);
    const tickUpper = Number(decoded[6]);
    const liquidity = decoded[7];
    const poolData = await ethCall(factory, ifaceFactory.encodeFunctionData("getPool", [token0, token1, fee]));
    const [pool] = ifaceFactory.decodeFunctionResult("getPool", poolData);
    console.log(`--- NFT #${id.toString()} ---`);
    console.log(`Pool MRKL / WETH-B (Fee ${fee}): ${pool}`);
    if (pool === "0x0000000000000000000000000000000000000000") {
      console.log("Pool gak ketemu, skip hitung amount");
      continue;
    }
    const slot0Data = await ethCall(pool, ifacePool.encodeFunctionData("slot0", []));
    const [sqrtPriceX96, currentTickRaw] = ifacePool.decodeFunctionResult("slot0", slot0Data);
    const currentTick = Number(currentTickRaw);
    const sqrtLower = tickToSqrtPriceX96(tickLower);
    const sqrtUpper = tickToSqrtPriceX96(tickUpper);
    const sqrtCurrent = BigInt(sqrtPriceX96.toString());
    const { amount0, amount1 } = getAmountsForLiquidity(liquidity, sqrtCurrent, sqrtLower, sqrtUpper);
    const isToken0Mrkl = token0.toLowerCase() === MRKL.toLowerCase();
    const mrklAmount = isToken0Mrkl ? amount0 : amount1;
    const wethAmount = isToken0Mrkl ? amount1 : amount0;
    totalWethB += wethAmount;
    totalMrkl += mrklAmount;
    console.log(`Current tick: ${currentTick}`);
    console.log(`Range: ${tickLower} - ${tickUpper}`);
    console.log(`Liquidity: ${liquidity.toString()}`);
    console.log(`WETH-B di posisi ini: ${ethers.formatEther(wethAmount)}`);
    console.log(`MRKL di posisi ini: ${ethers.formatEther(mrklAmount)}`);
  }

  console.log("--- TOTAL DI 2 NFT MRKL / WETH-B ---");
  console.log("Total WETH-B ke-lock:", ethers.formatEther(totalWethB));
  console.log("Total MRKL ke-lock:", ethers.formatEther(totalMrkl));
  console.log("WETH-B ini beda kontrak sama WETH-A yang di 3 NFT tadi, jangan dicampur, kalo di-unwrap harus pake kontrak WETH-B");
}

main().catch((e) => { console.error(e); process.exit(1); });