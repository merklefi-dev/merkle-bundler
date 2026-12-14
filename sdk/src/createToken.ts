import { ethers } from "ethers";
import { ACTIONS, CREATE_TOKEN_FEE } from "./constants.js";
import type { Action, CreateTokenParams, BundleResult } from "./types.js";
import { executeBundle } from "./executeBundle.js";

export const CREATION_FEE = CREATE_TOKEN_FEE;

export function buildCreateTokenAction(p: CreateTokenParams): Action {
  const deadline = (p as any).deadline ?? Math.floor(Date.now() / 1000) + 3600;

  const data = ethers.AbiCoder.defaultAbiCoder().encode(
    ["string", "string", "uint256", "uint8", "bool", "string"],
    [
      p.name,
      p.symbol,
      p.initialSupply ?? p.supply ?? 0n,
      p.decimals ?? 18,
      (p as any).mintable ?? false,
      (p as any).logoURI ?? ""
    ]
  );

  return {
    actionType: ACTIONS.CREATE_TOKEN,
    adapter: ethers.ZeroAddress,
    tokenA: ethers.ZeroAddress,
    tokenB: ethers.ZeroAddress,
    to: p.to ?? p.recipient ?? ethers.ZeroAddress,
    amountA: CREATE_TOKEN_FEE,
    amountB: 0n,
    deadline,
    data
  };
}

export async function createToken(signer: ethers.Signer, p: CreateTokenParams): Promise<BundleResult> {
  const action = buildCreateTokenAction(p);
  return executeBundle(signer, [action], { atomic: false });
}

export function getCreateTokenFee(): bigint {
  return CREATE_TOKEN_FEE;
}