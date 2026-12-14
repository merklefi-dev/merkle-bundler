import { ethers } from "ethers";
import { ACTIONS, ADAPTERS, WETH, USDC } from "./constants.js";
import type { Action } from "./types.js";

export interface ChainedSwapParams {
  tokenIn: string;
  tokenMid: string;
  tokenOut: string;
  amountIn: bigint;
  to: string;
  adapter?: string;
  adapterMid?: string;
  deadline?: number;
}

export function buildChainedSwapActions(p: ChainedSwapParams): Action[] {
  const adapter1 = p.adapter ?? ADAPTERS.UniswapV3;
  const adapter2 = p.adapterMid ?? ADAPTERS.UniswapV3;
  const deadline = p.deadline ?? Math.floor(Date.now() / 1000) + 3600;

  const pull: Action = {
    actionType: ACTIONS.PULL,
    adapter: ethers.ZeroAddress,
    tokenA: p.tokenIn,
    tokenB: ethers.ZeroAddress,
    to: ethers.ZeroAddress,
    amountA: p.amountIn,
    amountB: 0n,
    deadline,
    data: "0x"
  };

  const swap1: Action = {
    actionType: ACTIONS.SWAP,
    adapter: adapter1,
    tokenA: p.tokenIn,
    tokenB: p.tokenMid,
    to: ethers.ZeroAddress,
    amountA: p.amountIn,
    amountB: 0n,
    deadline,
    data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000])
  };

  const swap2: Action = {
    actionType: ACTIONS.SWAP,
    adapter: adapter2,
    tokenA: p.tokenMid,
    tokenB: p.tokenOut,
    to: p.to,
    amountA: 0n,
    amountB: 0n,
    deadline,
    data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000])
  };

  return [pull, swap1, swap2];
}

export function buildWethToUsdcToNvdaActions(amountIn: bigint, to: string, nvdaAddress: string): Action[] {
  return buildChainedSwapActions({
    tokenIn: WETH,
    tokenMid: USDC,
    tokenOut: nvdaAddress,
    amountIn,
    to
  });
}