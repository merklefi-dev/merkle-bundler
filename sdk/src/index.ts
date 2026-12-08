import { ethers } from "ethers";

export const BUNDLER_V5 = "0xa164F11dC883Cb740303CC744C297B9fEB3dF978";
export const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
export const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
export const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
export const NVDAx = "0x0F19989b827Bc031e68ac5D06642BfB118800EFA";
export const SPYx = "0xCc53FAeD0c419a0a67FFA45a5908Dee43a689313";
export const TSLAx = "0x0fFd5526C3eE0c2346fB5A1Ba61b8DB8165Bc7Ea";

export const UNISWAP_FACTORY = "0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e";
export const UNISWAP_QUOTER = "0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B";
export const UNISWAP_ADAPTER = "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23";

export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
export const ALL = ethers.MaxUint256;
export const MAX_USER_ACTIONS = 5;
export const BASE_TIP = ethers.parseEther("0.000001");
export const PER_ACTION_TIP = ethers.parseEther("0.0000001");
export const MIN_TIP = ethers.parseEther("0.000001");

export const ACTION_SEND = 0;
export const ACTION_SWAP = 1;
export const ACTION_ADD_LIQUIDITY = 2;
export const ACTION_REMOVE_LIQUIDITY = 3;
export const ACTION_WRAP = 4;
export const ACTION_UNWRAP = 5;
export const ACTION_PULL = 6;
export const ACTION_CREATE_POOL = 7;

export const FEE_TIERS = [100, 500, 3000, 10000];

export type Action = {
  actionType: number;
  adapter: string;
  tokenA: string;
  tokenB: string;
  to: string;
  amountA: bigint;
  amountB: bigint;
  deadline: number;
  data: string;
};

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
];

const BUNDLER_ABI = [
  "function getAdapters() view returns (address[])",
  "function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) payable",
  "function executeActionsWithTip((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer, uint256 userTip) payable",
  "function previewDynamicTip(uint256 actionCount, uint256 estimatedGasFee) view returns (uint256)",
  "function getTipConfig() view returns (uint256, uint256, uint256, uint256)",
];

const FACTORY_ABI = ["function getPool(address,address,uint24) view returns (address)"];
const QUOTER_ABI = ["function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96)) view returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)"];

export function getRequiredTip(userActionCount: number): bigint {
  const required = BASE_TIP + PER_ACTION_TIP * BigInt(userActionCount);
  return required < MIN_TIP ? MIN_TIP : required;
}

export function countUserActions(actions: Action[]): number {
  return actions.filter((a) => a.actionType !== ACTION_PULL).length;
}

export function buildDeadline(secondsFromNow = 3600): number {
  return Math.floor(Date.now() / 1000) + secondsFromNow;
}

export function encodeSwapFee(fee: number): string {
  return ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [fee]);
}

export function pullAction(token: string, amount: bigint, deadline: number): Action {
  return {
    actionType: ACTION_PULL,
    adapter: ZERO_ADDRESS,
    tokenA: token,
    tokenB: ZERO_ADDRESS,
    to: ZERO_ADDRESS,
    amountA: amount,
    amountB: 0n,
    deadline,
    data: "0x",
  };
}

export function swapAction(tokenA: string, tokenB: string, amountIn: bigint, fee: number, adapter: string, deadline: number): Action {
  return {
    actionType: ACTION_SWAP,
    adapter,
    tokenA,
    tokenB,
    to: ZERO_ADDRESS,
    amountA: amountIn,
    amountB: 0n,
    deadline,
    data: encodeSwapFee(fee),
  };
}

export function sendAction(token: string, to: string, amount: bigint, deadline: number): Action {
  return {
    actionType: ACTION_SEND,
    adapter: ZERO_ADDRESS,
    tokenA: token,
    tokenB: ZERO_ADDRESS,
    to,
    amountA: amount,
    amountB: 0n,
    deadline,
    data: "0x",
  };
}

export async function getDecimals(provider: ethers.Provider, token: string): Promise<number> {
  const c = new ethers.Contract(token, ERC20_ABI, provider);
  return Number(await c.decimals());
}

export async function ensureApproval(
  signer: ethers.Signer,
  token: string,
  spender: string,
  amount: bigint
): Promise<void> {
  const c = new ethers.Contract(token, ERC20_ABI, signer);
  const owner = await signer.getAddress();
  const allow: bigint = await c.allowance(owner, spender);
  if (allow < amount) {
    const tx = await c.approve(spender, ethers.MaxUint256);
    await tx.wait();
  }
}

export type RouteQuote = {
  kind: "direct" | "viaUSDC";
  fee1: number;
  fee2: number | null;
  amountOut: bigint;
  leg1Out: bigint | null;
};

export async function findBestRoute(
  provider: ethers.Provider,
  tokenIn: string,
  tokenOut: string,
  amountIn: bigint
): Promise<RouteQuote | null> {
  const factory = new ethers.Contract(UNISWAP_FACTORY, FACTORY_ABI, provider);
  const quoter = new ethers.Contract(UNISWAP_QUOTER, QUOTER_ABI, provider);

  async function quote(a: string, b: string, fee: number, amount: bigint): Promise<bigint | null> {
    const pool: string = await factory.getPool(a, b, fee);
    if (pool === ZERO_ADDRESS) return null;
    try {
      const [out] = await quoter.quoteExactInputSingle({
        tokenIn: a,
        tokenOut: b,
        amountIn: amount,
        fee,
        sqrtPriceLimitX96: 0,
      });
      return out as bigint;
    } catch {
      return null;
    }
  }

  let best: RouteQuote | null = null;

  for (const fee of FEE_TIERS) {
    const out = await quote(tokenIn, tokenOut, fee, amountIn);
    if (out === null) continue;
    if (!best || out > best.amountOut) {
      best = { kind: "direct", fee1: fee, fee2: null, amountOut: out, leg1Out: null };
    }
  }

  if (tokenIn !== USDC && tokenOut !== USDC) {
    for (const fee1 of FEE_TIERS) {
      const leg1 = await quote(tokenIn, USDC, fee1, amountIn);
      if (leg1 === null) continue;
      for (const fee2 of FEE_TIERS) {
        const leg2 = await quote(USDC, tokenOut, fee2, leg1);
        if (leg2 === null) continue;
        if (!best || leg2 > best.amountOut) {
          best = { kind: "viaUSDC", fee1, fee2, amountOut: leg2, leg1Out: leg1 };
        }
      }
    }
  }

  return best;
}

export type ChainedSwapInput = {
  mode: "25" | "50" | "75" | "MAX" | "Custom";
  customAmount?: bigint;
  customIsFixed?: boolean;
  slippageBps?: number;
};

export function resolveChainedAmount(
  estimatedBalance: bigint,
  input: ChainedSwapInput
): { amount: bigint; maxCustom: bigint } {
  const slippageBps = input.slippageBps ?? 50;
  const maxCustom = (estimatedBalance * BigInt(10000 - slippageBps - 200)) / 10000n;
  const cap95 = (estimatedBalance * 95n) / 100n;

  if (input.mode === "MAX") return { amount: estimatedBalance, maxCustom };
  if (input.mode === "25") return { amount: (estimatedBalance * 25n) / 100n, maxCustom };
  if (input.mode === "50") return { amount: (estimatedBalance * 50n) / 100n, maxCustom };
  if (input.mode === "75") return { amount: (estimatedBalance * 75n) / 100n, maxCustom };

  const custom = input.customAmount ?? 0n;
  if (input.customIsFixed) {
    return { amount: custom, maxCustom };
  }
  return { amount: custom > cap95 ? cap95 : custom, maxCustom };
}

export async function buildChainedSwapActions(
  provider: ethers.Provider,
  tokenIn: string,
  tokenOut: string,
  amountIn: bigint,
  adapter: string,
  deadline: number
): Promise<Action[]> {
  const route = await findBestRoute(provider, tokenIn, tokenOut, amountIn);
  if (!route) throw new Error("No route found");

  const actions: Action[] = [pullAction(tokenIn, amountIn, deadline)];

  if (route.kind === "direct") {
    actions.push(swapAction(tokenIn, tokenOut, amountIn, route.fee1, adapter, deadline));
  } else {
    actions.push(swapAction(tokenIn, USDC, amountIn, route.fee1, adapter, deadline));
    actions.push(swapAction(USDC, tokenOut, ALL, route.fee2 as number, adapter, deadline));
  }

  return actions;
}

export async function executeBundle(
  signer: ethers.Signer,
  actions: Action[],
  atomic = false,
  referrer: string = ZERO_ADDRESS,
  bundlerAddress: string = BUNDLER_V5
): Promise<ethers.TransactionReceipt | null> {
  const userCount = countUserActions(actions);
  if (userCount > MAX_USER_ACTIONS) {
    throw new Error("Max 5 actions per bundle, split into 2 bundles");
  }
  if (userCount === 0) throw new Error("No user actions");

  const tip = getRequiredTip(userCount);
  const bundler = new ethers.Contract(bundlerAddress, BUNDLER_ABI, signer);
  const tx = await bundler.executeActions(actions, atomic, referrer, { value: tip });
  return await tx.wait();
}

export function getBundler(signerOrProvider: ethers.Signer | ethers.Provider, bundlerAddress: string = BUNDLER_V5) {
  return new ethers.Contract(bundlerAddress, BUNDLER_ABI, signerOrProvider);
}