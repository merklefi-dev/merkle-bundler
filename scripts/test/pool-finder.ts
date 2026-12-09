import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;

  const FACTORY = "0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e";
  const QUOTER = "0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const NVDAx = "0x0F19989b827Bc031e68ac5D06642BfB118800EFA";

  const factory = new ethers.Contract(
    FACTORY,
    ["function getPool(address,address,uint24) view returns (address)"],
    connection.ethers.provider
  );

  const quoter = new ethers.Contract(
    QUOTER,
    ["function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96)) view returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)"],
    connection.ethers.provider
  );

  const amountIn = ethers.parseEther("0.01");
  console.log("AmountIn: 0.01 WETH");
  console.log("---");

  async function quote(tokenIn: string, tokenOut: string, fee: number, amount: bigint) {
    const pool = await factory.getPool(tokenIn, tokenOut, fee);
    if (pool === "0x0000000000000000000000000000000000000000") {
      return null;
    }
    try {
      const [amountOut] = await quoter.quoteExactInputSingle({
        tokenIn,
        tokenOut,
        amountIn: amount,
        fee,
        sqrtPriceLimitX96: 0,
      });
      return { pool, fee, amountOut };
    } catch {
      return null;
    }
  }

  console.log("1. DIRECT WETH -> NVDAx");
  let bestDirect = null as any;
  for (const fee of [100, 500, 3000, 10000]) {
    const r = await quote(WETH, NVDAx, fee, amountIn);
    if (!r) {
      console.log(`  fee ${fee}: pool not found / quote failed, skip`);
      continue;
    }
    console.log(`  fee ${fee}: pool ${r.pool} -> ${ethers.formatUnits(r.amountOut, 18)} NVDAx`);
    if (!bestDirect || r.amountOut > bestDirect.amountOut) bestDirect = r;
  }
  if (bestDirect) console.log(`  => BEST DIRECT: fee ${bestDirect.fee}, ${ethers.formatUnits(bestDirect.amountOut, 18)} NVDAx`);
  else console.log("  => DIRECT: no pool");

  console.log("---");
  console.log("2. VIA USDC: WETH -> USDC -> NVDAx");
  let bestVia = null as any;
  for (const fee1 of [100, 500, 3000, 10000]) {
    const leg1 = await quote(WETH, USDC, fee1, amountIn);
    if (!leg1) {
      console.log(`  leg1 fee ${fee1}: pool not found / quote failed, skip`);
      continue;
    }
    for (const fee2 of [100, 500, 3000, 10000]) {
      const leg2 = await quote(USDC, NVDAx, fee2, leg1.amountOut);
      if (!leg2) continue;
      const total = leg2.amountOut;
      console.log(`  fee ${fee1} + ${fee2}: ${ethers.formatUnits(leg1.amountOut, 18)} USDC -> ${ethers.formatUnits(total, 18)} NVDAx`);
      if (!bestVia || total > bestVia.amountOut) {
        bestVia = { fee1, fee2, leg1Out: leg1.amountOut, amountOut: total };
      }
    }
  }
  if (bestVia) console.log(`  => BEST VIA USDC: fee ${bestVia.fee1} + ${bestVia.fee2}, ${ethers.formatUnits(bestVia.amountOut, 18)} NVDAx`);
  else console.log("  => VIA USDC: no pool");

  console.log("---");
  console.log("3. KEPUTUSAN:");
  if (bestDirect && bestVia) {
    if (bestVia.amountOut > bestDirect.amountOut) console.log(`  MENANG VIA USDC fee ${bestVia.fee1} + ${bestVia.fee2}`);
    else console.log(`  MENANG DIRECT fee ${bestDirect.fee}`);
  } else if (bestDirect) {
    console.log(`  ONLY DIRECT AVAILABLE: fee ${bestDirect.fee}`);
  } else if (bestVia) {
    console.log(`  ONLY VIA USDC AVAILABLE: fee ${bestVia.fee1} + ${bestVia.fee2}`);
  } else {
    console.log("  NO ROUTE FOUND");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

