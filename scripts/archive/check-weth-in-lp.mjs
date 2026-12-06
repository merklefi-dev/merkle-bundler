import { ethers } from "ethers";

async function main() {
  const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
  const POOL_10000 = "0x9f53e0ac9663807cf177b13feA5ceBa40c8f8621";
  const POOL_3000 = "0x9e3c1f2cf2810e615c307e7c19fed88b1cd23b97";
  const WETH = "0x4c5ad485c18216aaf0d0a13dc1b1f1f76460503a";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";

  const POOL_ABI = [
    "function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)"
  ];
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
    const price = Math.pow(1.0001, tick);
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

  const positions = [
    { id: 4249n, pool: POOL_10000, fee: 10000, tickLower: 68000, tickUpper: 70000, liquidity: 6010447315666414465n, token0IsWeth: true },
    { id: 4242n, pool: POOL_3000, fee: 3000, tickLower: 63060, tickUpper: 75120, liquidity: 606698601854298964n, token0IsWeth: true },
    { id: 4241n, pool: POOL_3000, fee: 3000, tickLower: 63060, tickUpper: 75120, liquidity: 1213397203708597929n, token0IsWeth: true },
  ];

  let totalWeth = 0n;
  let totalMrkl = 0n;

  for (const p of positions) {
    const slot0Data = await ethCall(p.pool, ifacePool.encodeFunctionData("slot0", []));
    const [sqrtPriceX96, currentTick] = ifacePool.decodeFunctionResult("slot0", slot0Data);
    const sqrtLower = tickToSqrtPriceX96(p.tickLower);
    const sqrtUpper = tickToSqrtPriceX96(p.tickUpper);
    const sqrtCurrent = BigInt(sqrtPriceX96.toString());
    const { amount0, amount1 } = getAmountsForLiquidity(p.liquidity, sqrtCurrent, sqrtLower, sqrtUpper);
    const wethAmount = p.token0IsWeth ? amount0 : amount1;
    const mrklAmount = p.token0IsWeth ? amount1 : amount0;
    totalWeth += wethAmount;
    totalMrkl += mrklAmount;
    console.log(`--- NFT #${p.id.toString()} (Fee ${p.fee}) ---`);
    console.log(`Current tick pool: ${currentTick}`);
    console.log(`Range: ${p.tickLower} - ${p.tickUpper}`);
    console.log(`Liquidity: ${p.liquidity.toString()}`);
    console.log(`WETH di posisi ini: ${ethers.formatEther(wethAmount)}`);
    console.log(`MRKL di posisi ini: ${ethers.formatEther(mrklAmount)}`);
  }

  console.log("--- TOTAL DI 3 NFT MRKL/WETH ---");
  console.log("Total WETH ke-lock di LP:", ethers.formatEther(totalWeth));
  console.log("Total MRKL ke-lock di LP:", ethers.formatEther(totalMrkl));
  console.log("Kalo di-unwrap semua, ETH lu nambah segitu (plus ETH wallet 10.19 yang udah ada)");
}

main().catch((e) => { console.error(e); process.exit(1); });