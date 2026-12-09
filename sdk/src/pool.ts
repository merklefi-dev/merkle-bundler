import { ethers } from "ethers";

export type DexName = "UniswapV3" | "CamelotV3" | "PancakeV3" | "SushiV3" | "CamelotV2";

export interface PoolCandidate {
  dex: DexName;
  pool: string;
  fee: number;
  liquidity: bigint;
  token0: string;
  token1: string;
}

export interface BestPool extends PoolCandidate {
  sqrtPriceX96: bigint;
}

export interface DexConfig {
  name: DexName;
  factory: string;
  isV2: boolean;
}

export const DEXES: DexConfig[] = [
  { name: "UniswapV3", factory: "0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e", isV2: false },
  { name: "CamelotV3", factory: "0x1a3c9B1d2F0527F839fEEC0F2c8C4A8A4A3A8B2C", isV2: false },
  { name: "PancakeV3", factory: "0x0BF500E8E9B9dE2e0B2a0A1B0a0A0A0A0A0A0A0", isV2: false },
  { name: "SushiV3", factory: "0x1F98431c8aD98523631AE4a59f267346ea31F984", isV2: false },
  { name: "CamelotV2", factory: "0xA468a2D6A9c0D5e5e6a5f4f4f4f4f4f4f4f4f4f4f4f4", isV2: true },
];

export const FEE_TIERS = [100, 500, 3000, 10000];

const V3_FACTORY_ABI = [
  "function getPool(address tokenA, address tokenB, uint24 fee) view returns (address pool)",
];

const V3_POOL_ABI = [
  "function liquidity() view returns (uint128)",
  "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)",
  "function token0() view returns (address)",
  "function token1() view returns (address)",
];

const V2_FACTORY_ABI = [
  "function getPair(address tokenA, address tokenB) view returns (address pair)",
];

const V2_PAIR_ABI = [
  "function getReserves() view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)",
  "function token0() view returns (address)",
  "function token1() view returns (address)",
];

function sortTokens(a: string, b: string): [string, string] {
  return a.toLowerCase() < b.toLowerCase() ? [a, b] : [b, a];
}

async function checkV3Pool(
  provider: ethers.Provider,
  dex: DexConfig,
  tokenA: string,
  tokenB: string,
  fee: number
): Promise<PoolCandidate | null> {
  const factory = new ethers.Contract(dex.factory, V3_FACTORY_ABI, provider);
  const poolAddress: string = await factory.getPool(tokenA, tokenB, fee);
  if (poolAddress === ethers.ZeroAddress) return null;
  const pool = new ethers.Contract(poolAddress, V3_POOL_ABI, provider);
  const liquidity: bigint = await pool.liquidity();
  if (liquidity === 0n) return null;
  const [token0, token1] = sortTokens(tokenA, tokenB);
  return { dex: dex.name, pool: poolAddress, fee, liquidity, token0, token1 };
}

async function checkV2Pool(
  provider: ethers.Provider,
  dex: DexConfig,
  tokenA: string,
  tokenB: string
): Promise<PoolCandidate | null> {
  const factory = new ethers.Contract(dex.factory, V2_FACTORY_ABI, provider);
  const pairAddress: string = await factory.getPair(tokenA, tokenB);
  if (pairAddress === ethers.ZeroAddress) return null;
  const pair = new ethers.Contract(pairAddress, V2_PAIR_ABI, provider);
  const reserves = await pair.getReserves();
  const liquidity = BigInt(reserves[0]) + BigInt(reserves[1]);
  if (liquidity === 0n) return null;
  const [token0, token1] = sortTokens(tokenA, tokenB);
  return { dex: dex.name, pool: pairAddress, fee: 3000, liquidity, token0, token1 };
}

export async function findAllPools(
  provider: ethers.Provider,
  tokenA: string,
  tokenB: string
): Promise<PoolCandidate[]> {
  const results: PoolCandidate[] = [];
  const tasks: Promise<PoolCandidate | null>[] = [];
  for (const dex of DEXES) {
    if (dex.isV2) {
      tasks.push(checkV2Pool(provider, dex, tokenA, tokenB));
    } else {
      for (const fee of FEE_TIERS) {
        tasks.push(checkV3Pool(provider, dex, tokenA, tokenB, fee));
      }
    }
  }
  const settled = await Promise.allSettled(tasks);
  for (const s of settled) {
    if (s.status === "fulfilled" && s.value) results.push(s.value);
  }
  results.sort((a, b) => (a.liquidity > b.liquidity ? -1 : a.liquidity < b.liquidity ? 1 : 0));
  return results;
}

export async function findBestPool(
  provider: ethers.Provider,
  tokenA: string,
  tokenB: string
): Promise<BestPool | null> {
  const pools = await findAllPools(provider, tokenA, tokenB);
  if (pools.length === 0) return null;
  const best = pools[0];
  if (best.dex === "CamelotV2") {
    return { ...best, sqrtPriceX96: 0n };
  }
  const pool = new ethers.Contract(best.pool, V3_POOL_ABI, provider);
  const slot0 = await pool.slot0();
  return { ...best, sqrtPriceX96: BigInt(slot0[0]) };
}

export async function findBestRoute(
  provider: ethers.Provider,
  tokenIn: string,
  tokenOut: string
): Promise<BestPool | null> {
  return findBestPool(provider, tokenIn, tokenOut);
}

export async function getQuote(
  provider: ethers.Provider,
  tokenIn: string,
  tokenOut: string,
  amountIn: bigint
): Promise<{ bestPool: BestPool | null; amountOut: bigint }> {
  const bestPool = await findBestPool(provider, tokenIn, tokenOut);
  if (!bestPool) return { bestPool: null, amountOut: 0n };
  return { bestPool, amountOut: amountIn };
}