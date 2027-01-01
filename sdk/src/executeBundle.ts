import { ethers } from "ethers";
import { ACTIONS, ADAPTERS, BUNDLER, CREATE_TOKEN_FEE } from "./constants.js";
import type { Action, ActionInput, BundleResult } from "./types.js";

export interface ExecuteBundleOptions {
  atomic?: boolean;
  deadline?: number;
  referrer?: string;
  estimatedGasFee?: bigint;
  extraEth?: bigint;
  value?: bigint;
  bundlerAddress?: string;
}

export interface ExecuteBundleParams extends ExecuteBundleOptions {
  signer: ethers.Signer;
  actions: any[];
}

const BUNDLER_ABI = [
  "function executeActions((uint8 actionType,address adapter,address tokenA,address tokenB,address to,uint256 amountA,uint256 amountB,uint256 deadline,bytes data)[] actions,bool atomic,address referrer,uint256 estimatedGasFee) payable",
  "function previewBundleCost(uint256 actionCount,uint256 estimatedGasFee,uint256 createTokenCount) view returns (uint256 tip,uint256 factoryFees,uint256 total)",
  "function baseTip() view returns (uint256)",
  "function createTokenFee() view returns (uint256)"
];

const ERC20_ABI = [
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)"
];

function bigintSqrt(n: bigint): bigint {
  if (n < 0n) throw new Error("sqrt of negative");
  if (n < 2n) return n;
  let x = n;
  let y = (x + 1n) / 2n;
  while (y < x) {
    x = y;
    y = (x + n / x) / 2n;
  }
  return x;
}

function sqrtPriceFromAmounts(tokenA: string, tokenB: string, amountA: bigint, amountB: bigint): bigint {
  const aIsToken0 = tokenA.toLowerCase() < tokenB.toLowerCase();
  const amount0 = aIsToken0 ? amountA : amountB;
  const amount1 = aIsToken0 ? amountB : amountA;
  if (amount0 <= 0n || amount1 <= 0n) return 79228162514264337593543950336n;
  return bigintSqrt((amount1 << 192n) / amount0);
}

function normalizeActions(input: any[], deadline: number): Action[] {
  const out: Action[] = [];
  for (const a of input) {
    if (typeof a.actionType === "number") {
      const needsAdapter = [ACTIONS.SWAP, ACTIONS.ADD_LIQUIDITY, ACTIONS.REMOVE_LIQUIDITY, ACTIONS.CREATE_POOL].includes(a.actionType);
      out.push({
        actionType: a.actionType,
        adapter: a.adapter ?? (needsAdapter ? ADAPTERS.UniswapV3 : ethers.ZeroAddress),
        tokenA: a.tokenA ?? ethers.ZeroAddress,
        tokenB: a.tokenB ?? ethers.ZeroAddress,
        to: a.to ?? ethers.ZeroAddress,
        amountA: a.amountA ?? 0n,
        amountB: a.amountB ?? 0n,
        deadline: a.deadline ?? deadline,
        data: a.data ?? "0x"
      });
      continue;
    }
    const type = String(a.type || a.kind || "").toUpperCase();
    if (type === "CREATE_TOKEN") {
      const supply = BigInt(a.initialSupply ?? a.supply ?? 0);
      const data = ethers.AbiCoder.defaultAbiCoder().encode(
        ["string", "string", "uint256", "uint8", "bool", "string"],
        [a.name, a.symbol, supply, a.decimals ?? 18, a.mintable ?? false, a.logoURI ?? ""]
      );
      out.push({
        actionType: ACTIONS.CREATE_TOKEN,
        adapter: ethers.ZeroAddress,
        tokenA: ethers.ZeroAddress,
        tokenB: ethers.ZeroAddress,
        to: a.to ?? a.recipient ?? ethers.ZeroAddress,
        amountA: CREATE_TOKEN_FEE,
        amountB: 0n,
        deadline,
        data
      });
    } else if (type === "CREATE_POOL") {
      const fee = a.fee ?? 3000;
      const lp = input.find((x) => String(x.type || x.kind || "").toUpperCase() === "ADD_LIQUIDITY");
      const sqrtPriceX96 = a.sqrtPriceX96 !== undefined
        ? BigInt(a.sqrtPriceX96)
        : lp
          ? sqrtPriceFromAmounts(a.tokenA, a.tokenB, BigInt(lp.amountA), BigInt(lp.amountB))
          : 79228162514264337593543950336n;
      out.push({
        actionType: ACTIONS.CREATE_POOL,
        adapter: a.adapter ?? ADAPTERS.UniswapV3,
        tokenA: a.tokenA,
        tokenB: a.tokenB,
        to: ethers.ZeroAddress,
        amountA: 0n,
        amountB: 0n,
        deadline,
        data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [fee, sqrtPriceX96])
      });
    } else if (type === "ADD_LIQUIDITY") {
      const fee = a.fee ?? 3000;
      const spacing = fee === 100 ? 1 : fee === 500 ? 10 : fee === 3000 ? 60 : 200;
      const maxTick = Math.floor(887272 / spacing) * spacing;
      const amountA = BigInt(a.amountA);
      const amountB = BigInt(a.amountB);
      out.push({
        actionType: ACTIONS.PULL,
        adapter: ethers.ZeroAddress,
        tokenA: a.tokenA,
        tokenB: ethers.ZeroAddress,
        to: ethers.ZeroAddress,
        amountA,
        amountB: 0n,
        deadline: 0,
        data: "0x"
      });
      out.push({
        actionType: ACTIONS.PULL,
        adapter: ethers.ZeroAddress,
        tokenA: a.tokenB,
        tokenB: ethers.ZeroAddress,
        to: ethers.ZeroAddress,
        amountA: amountB,
        amountB: 0n,
        deadline: 0,
        data: "0x"
      });
      out.push({
        actionType: ACTIONS.ADD_LIQUIDITY,
        adapter: a.adapter ?? ADAPTERS.UniswapV3,
        tokenA: a.tokenA,
        tokenB: a.tokenB,
        to: a.to ?? ethers.ZeroAddress,
        amountA,
        amountB,
        deadline,
        data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [fee, -maxTick, maxTick])
      });
    } else if (type === "DEPOSIT_VAULT") {
      out.push({
        actionType: ACTIONS.DEPOSIT_VAULT,
        adapter: ethers.ZeroAddress,
        tokenA: a.vault ?? a.tokenA,
        tokenB: a.asset ?? a.tokenB,
        to: a.to ?? ethers.ZeroAddress,
        amountA: BigInt(a.amount ?? a.amountA),
        amountB: 0n,
        deadline,
        data: "0x"
      });
    } else if (type === "WITHDRAW_VAULT") {
      out.push({
        actionType: ACTIONS.WITHDRAW_VAULT,
        adapter: ethers.ZeroAddress,
        tokenA: a.vault ?? a.tokenA,
        tokenB: ethers.ZeroAddress,
        to: a.to ?? ethers.ZeroAddress,
        amountA: BigInt(a.shares ?? a.amount ?? a.amountA),
        amountB: 0n,
        deadline,
        data: "0x"
      });    } else {
      throw new Error("Unsupported action descriptor: " + type);
    }
  }
  const explicit = new Map<string, bigint>();
  for (const a of out) {
    if (a.actionType === ACTIONS.PULL) explicit.set(a.tokenA.toLowerCase(), (explicit.get(a.tokenA.toLowerCase()) || 0n) + a.amountA);
  }
  const produced = new Set<string>();
  const needed = new Map<string, { token: string; amount: bigint }>();
  const need = (token: string, amount: bigint) => {
    if (!token || token === ethers.ZeroAddress || amount <= 0n) return;
    if (produced.has(token.toLowerCase())) return;
    const key = token.toLowerCase();
    const cur = needed.get(key);
    needed.set(key, { token, amount: (cur ? cur.amount : 0n) + amount });
  };
  for (const a of out) {
    if (a.actionType === ACTIONS.SEND || a.actionType === ACTIONS.SWAP) need(a.tokenA, a.amountA);
    else if (a.actionType === ACTIONS.ADD_LIQUIDITY) { need(a.tokenA, a.amountA); need(a.tokenB, a.amountB); }
    else if (a.actionType === ACTIONS.DEPOSIT_VAULT) need(a.tokenB, a.amountA);
    else if (a.actionType === ACTIONS.WITHDRAW_VAULT) need(a.tokenA, a.amountA);
    if (a.actionType === ACTIONS.SWAP) produced.add(a.tokenB.toLowerCase());
  }
  const autoPulls: Action[] = [];
  for (const { token, amount } of needed.values()) {
    const rest = amount - (explicit.get(token.toLowerCase()) || 0n);
    if (rest > 0n) autoPulls.push({ actionType: ACTIONS.PULL, adapter: ethers.ZeroAddress, tokenA: token, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: rest, amountB: 0n, deadline: 0, data: "0x" });
  }
  return [...autoPulls, ...out];
}

export async function executeBundle(params: ExecuteBundleParams): Promise<BundleResult>;
export async function executeBundle(signer: ethers.Signer, actions: ActionInput[], options?: ExecuteBundleOptions): Promise<BundleResult>;
export async function executeBundle(
  signerOrParams: ethers.Signer | ExecuteBundleParams,
  actionsArg?: ActionInput[],
  optionsArg: ExecuteBundleOptions = {}
): Promise<BundleResult> {
  const isParams = (signerOrParams as ExecuteBundleParams).signer !== undefined;
  const signer = isParams ? (signerOrParams as ExecuteBundleParams).signer : (signerOrParams as ethers.Signer);
  const options: ExecuteBundleOptions = isParams ? (signerOrParams as ExecuteBundleParams) : optionsArg;
  const inputActions: any[] = isParams ? (signerOrParams as ExecuteBundleParams).actions : (actionsArg ?? []);

  const atomic = options.atomic ?? false;
  const deadline = options.deadline ?? Math.floor(Date.now() / 1000) + 3600;
  const referrer = options.referrer ?? ethers.ZeroAddress;
  const estimatedGasFee = options.estimatedGasFee ?? 0n;
  const bundlerAddress = options.bundlerAddress ?? BUNDLER;
  const actions = normalizeActions(inputActions, deadline);

  const bundler = new ethers.Contract(bundlerAddress, BUNDLER_ABI, signer);
  const pulls = actions.filter((a) => a.actionType === ACTIONS.PULL);
  const rest = actions.filter((a) => a.actionType !== ACTIONS.PULL);
  rest.sort((a, b) => (a.actionType === ACTIONS.ADD_LIQUIDITY ? -1 : 0) - (b.actionType === ACTIONS.ADD_LIQUIDITY ? -1 : 0));
  const totals = new Map<string, bigint>();
  for (const p of pulls) totals.set(p.tokenA, (totals.get(p.tokenA) || 0n) + BigInt(p.amountA.toString()));
  const mergedPulls: Action[] = [...totals.entries()].map(([token, amt]) => ({
    actionType: ACTIONS.PULL,
    adapter: ethers.ZeroAddress,
    tokenA: token,
    tokenB: ethers.ZeroAddress,
    to: ethers.ZeroAddress,
    amountA: amt,
    amountB: 0n,
    deadline: 0,
    data: "0x"
  }));
  const ordered = [...mergedPulls, ...rest];

  const owner = await signer.getAddress();
  for (const p of mergedPulls) {
    const token = new ethers.Contract(p.tokenA, ERC20_ABI, signer);
    const allowance: bigint = await token.allowance(owner, bundlerAddress);
    if (allowance < p.amountA) {
      const approveTx = await token.approve(bundlerAddress, ethers.MaxUint256);
      await approveTx.wait();
    }
  }

  const createTokenCount = ordered.filter((a) => a.actionType === ACTIONS.CREATE_TOKEN).length;
  const userActionCount = ordered.filter((a) => a.actionType !== ACTIONS.PULL).length;
  const preview = await bundler.previewBundleCost(userActionCount, estimatedGasFee, createTokenCount);
  const tip = BigInt(preview[0].toString());
  const factoryFees = BigInt(preview[1].toString());
  const total = BigInt(preview[2].toString());

  let ethNeeded = 0n;
  for (const a of ordered) {
    if (a.actionType === ACTIONS.SEND && a.tokenA === ethers.ZeroAddress) ethNeeded += BigInt(a.amountA.toString());
    if (a.actionType === ACTIONS.WRAP) ethNeeded += BigInt(a.amountA.toString());
  }
  const extraEth = options.extraEth !== undefined ? BigInt(options.extraEth.toString()) : 0n;
  const valueToSend = options.value !== undefined ? BigInt(options.value.toString()) : total + ethNeeded + extraEth;

  const cleanActions = ordered.map((a) => ({
    actionType: a.actionType,
    adapter: a.adapter,
    tokenA: a.tokenA,
    tokenB: a.tokenB,
    to: a.to,
    amountA: a.amountA,
    amountB: a.amountB,
    deadline: a.deadline ?? deadline,
    data: a.data
  }));

  const tx = await bundler.executeActions(cleanActions, atomic, referrer, estimatedGasFee, { value: valueToSend, gasLimit: 5000000 });
  const receipt = await tx.wait();
  return {
    hash: receipt.hash,
    txHash: receipt.hash,
    receipt,
    tip,
    factoryFees,
    valueSent: valueToSend,
    successes: atomic ? Array(userActionCount).fill(true) : [],
    atomic
  } as BundleResult;
}

export async function executeBundleAtomic(signer: ethers.Signer, actions: ActionInput[], options: Omit<ExecuteBundleOptions, "atomic"> = {}): Promise<BundleResult> {
  return executeBundle(signer, actions, { ...options, atomic: true });
}

export async function executeBundleNonAtomic(signer: ethers.Signer, actions: ActionInput[], options: Omit<ExecuteBundleOptions, "atomic"> = {}): Promise<BundleResult> {
  return executeBundle(signer, actions, { ...options, atomic: false });
}


