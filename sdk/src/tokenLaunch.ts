import { ethers } from "ethers";
import { ACTIONS, ADAPTERS, WETH } from "./constants.js";
import type { Action, CreateTokenParams } from "./types.js";
import { buildCreateTokenAction } from "./createToken.js";

export interface TokenLaunchParams {
  tokenParams: CreateTokenParams;
  to: string;
  tokenB?: string;
  wantLP?: boolean;
  wantPool?: boolean;
  lpAmountA?: bigint;
  lpAmountB?: bigint;
  fee?: number;
  sqrtPriceX96?: bigint;
  deadline?: number;
}

export function buildTokenLaunchActions(p: TokenLaunchParams): Action[] {
  const actions: Action[] = [];
  const tokenB = p.tokenB ?? WETH;
  const fee = p.fee ?? 3000;
  const deadline = p.deadline ?? Math.floor(Date.now() / 1000) + 3600;
  const sqrtPriceX96 = p.sqrtPriceX96 ?? 79228162514264337593543950336n;
  const initialSupply = p.tokenParams.initialSupply ?? p.tokenParams.supply ?? 0n;
  const lpAmountA = p.lpAmountA ?? 0n;
  const lpAmountB = p.lpAmountB ?? 0n;

  actions.push(buildCreateTokenAction(p.tokenParams));

  if (p.wantPool) {
    actions.push({
      actionType: ACTIONS.CREATE_POOL,
      adapter: ADAPTERS.UniswapV3,
      tokenA: ethers.ZeroAddress,
      tokenB: tokenB,
      to: ethers.ZeroAddress,
      amountA: 0n,
      amountB: 0n,
      deadline,
      data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [fee, sqrtPriceX96])
    });
  }

  if (p.wantLP) {
    actions.push({
      actionType: ACTIONS.ADD_LIQUIDITY,
      adapter: ADAPTERS.UniswapV3,
      tokenA: ethers.ZeroAddress,
      tokenB: tokenB,
      to: p.to,
      amountA: lpAmountA,
      amountB: lpAmountB,
      deadline,
      data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [fee, -887220, 887220])
    });
  }

  const remainder = initialSupply - (p.wantLP ? lpAmountA : 0n);
  if (remainder > 0n) {
    actions.push({
      actionType: ACTIONS.SEND,
      adapter: ethers.ZeroAddress,
      tokenA: ethers.ZeroAddress,
      tokenB: ethers.ZeroAddress,
      to: p.to,
      amountA: remainder,
      amountB: 0n,
      deadline,
      data: "0x"
    });
  }

  return actions;
}