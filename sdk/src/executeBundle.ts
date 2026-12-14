import { ethers } from "ethers";
import { BUNDLER_V7, ACTIONS } from "./constants.js";
import type { Action, BundleResult } from "./types.js";

const BUNDLER_ABI = [
  "function executeActions((uint8 actionType,address adapter,address tokenA,address tokenB,address to,uint256 amountA,uint256 amountB,uint256 deadline,bytes data)[] actions,bool atomic,address referrer,uint256 estimatedGasFee) payable",
  "function previewBundleCost(uint256 actionCount,uint256 estimatedGasFee,uint256 createTokenCount) view returns (uint256 tip,uint256 factoryFees,uint256 total)",
  "function baseTip() view returns (uint256)",
  "function createTokenFee() view returns (uint256)"
];

export interface ExecuteBundleOptions {
  atomic?: boolean;
  extraEth?: bigint;
  estimatedGasFee?: bigint;
  value?: bigint;
  deadline?: number;
  referrer?: string;
}

export async function executeBundle(
  signer: ethers.Signer,
  actions: Action[],
  options: ExecuteBundleOptions = {}
): Promise<BundleResult> {
  const atomic = options.atomic ?? false;
  const deadline = options.deadline ?? Math.floor(Date.now() / 1000) + 3600;
  const referrer = options.referrer ?? ethers.ZeroAddress;
  const estimatedGasFee = options.estimatedGasFee ?? 0n;
  const bundler = new ethers.Contract(BUNDLER_V7, BUNDLER_ABI, signer);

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
    data: "0x",
  } as Action));
  const ordered = [...mergedPulls, ...rest];

  const createTokenCount = ordered.filter((a) => a.actionType === ACTIONS.CREATE_TOKEN).length;
  const userActionCount = ordered.filter((a) => a.actionType !== ACTIONS.PULL).length;

  const preview = await bundler.previewBundleCost(userActionCount, estimatedGasFee, createTokenCount);
  const tip = BigInt(preview[0].toString());
  const factoryFees = BigInt(preview[1].toString());
  const total = BigInt(preview[2].toString());

  let ethNeeded = 0n;
  for (const a of ordered) {
    if (a.actionType === ACTIONS.SEND && a.tokenA === ethers.ZeroAddress) {
      ethNeeded += BigInt(a.amountA.toString());
    }
    if (a.actionType === ACTIONS.WRAP) {
      ethNeeded += BigInt(a.amountA.toString());
    }
  }

  const extraEth = options.extraEth !== undefined ? BigInt(options.extraEth.toString()) : 0n;
  const valueToSend = options.value !== undefined
    ? BigInt(options.value.toString())
    : total + ethNeeded + extraEth;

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
    receipt,
    tip,
    factoryFees,
    valueSent: valueToSend,
    successes: [],
    atomic
  };
}

export async function executeBundleAtomic(
  signer: ethers.Signer,
  actions: Action[],
  options: Omit<ExecuteBundleOptions, "atomic"> = {}
): Promise<BundleResult> {
  return executeBundle(signer, actions, { ...options, atomic: true });
}

export async function executeBundleNonAtomic(
  signer: ethers.Signer,
  actions: Action[],
  options: Omit<ExecuteBundleOptions, "atomic"> = {}
): Promise<BundleResult> {
  return executeBundle(signer, actions, { ...options, atomic: false });
}