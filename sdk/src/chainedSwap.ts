import { ethers } from "ethers";

export type ChainedSwapOption = "25" | "50" | "75" | "MAX" | "CUSTOM";

export type ChainedSwapConfig = {
  option: ChainedSwapOption;
  customPercent?: number;
  customAmount?: bigint;
  totalBalance: bigint;
  estimatedSecondSwapBalance: bigint;
  slippageBps: number;
};

export function getChainedSwapAmount(config: ChainedSwapConfig): bigint {
  const { option, customPercent, customAmount, totalBalance, estimatedSecondSwapBalance, slippageBps } = config;

  if (slippageBps > 500) {
    const maxCustom = BigInt(10000 - slippageBps - 200) * totalBalance / 10000n;
    if (option === "CUSTOM" && customAmount) {
      return customAmount > maxCustom ? maxCustom : customAmount;
    }
    if (option === "MAX") return totalBalance;
  }

  if (option === "25") return totalBalance * 25n / 100n;
  if (option === "50") return totalBalance * 50n / 100n;
  if (option === "75") return totalBalance * 75n / 100n;
  if (option === "MAX") return totalBalance;
  if (option === "CUSTOM") {
    if (customAmount !== undefined) {
      const max95 = totalBalance * 95n / 100n;
      if (customAmount > max95) throw new Error("Custom max 95% of total estimated balance");
      if (customAmount <= 0n) throw new Error("Custom must be > 0");
      return customAmount;
    }
    const pct = customPercent || 0;
    if (pct > 95) throw new Error("Custom max 95% of total estimated balance");
    if (pct <= 0) throw new Error("Custom must be > 0%");
    return totalBalance * BigInt(Math.floor(pct * 100)) / 10000n;
  }
  throw new Error("Unknown chained swap option");
}

export function getSlippageForPair(tokenA: string, tokenB: string): number {
  const pair = `${tokenA}/${tokenB}`;
  if (pair === "WETH/USDC" || pair === "USDC/WETH") return 50;
  if (pair.includes("NVDAx") || pair.includes("SPYx") || pair.includes("TSLAx")) return 100;
  return 200;
}

export function getMinAmountOut(estimate: bigint, slippageBps: number): bigint {
  return estimate * BigInt(10000 - slippageBps) / 10000n;
}

export function buildChainedSwapActions(params: {
  adapter: string;
  tokenA: string;
  tokenMid: string;
  tokenB: string;
  amountInFirst: bigint;
  amountInSecond: bigint;
  minOutFirst: bigint;
  minOutSecond: bigint;
  feeFirst: number;
  feeSecond: number;
  recipient: string;
}) {
  const { adapter, tokenA, tokenMid, tokenB, amountInFirst, amountInSecond, minOutFirst, minOutSecond, feeFirst, feeSecond, recipient } = params;
  return [
    {
      actionType: 1,
      adapter,
      tokenA,
      tokenB: tokenMid,
      amountIn: amountInFirst,
      amountOutMin: minOutFirst,
      fee: feeFirst,
      recipient,
      extraData: "0x",
      deadline: Math.floor(Date.now() / 1000) + 3600,
      value: 0n,
      amountA: amountInFirst,
      amountB: 0n,
    },
    {
      actionType: 1,
      adapter,
      tokenA: tokenMid,
      tokenB,
      amountIn: amountInSecond,
      amountOutMin: minOutSecond,
      fee: feeSecond,
      recipient,
      extraData: "0x",
      deadline: Math.floor(Date.now() / 1000) + 3600,
      value: 0n,
      amountA: amountInSecond,
      amountB: 0n,
    },
  ];
}