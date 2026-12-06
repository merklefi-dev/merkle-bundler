// MerkleFi - Dynamic TIP helper
// Final TIP Model:
// minTip: 0.000001 ETH (Rp 28) - floor, locked in UI + contract
// BASE: 0.000001 ETH (Rp 28)
// perAction: 0.0000001 ETH (Rp 2.8) per action
// gasShare: 10% of gas fee, no cap
// UI shows TOTAL TIP only. Breakdown behind expandable detail.

import { ethers } from "ethers";

export const MIN_TIP = ethers.parseEther("0.000001"); // 0.000001 ETH
export const BASE_TIP = ethers.parseEther("0.000001"); // 0.000001 ETH
export const PER_ACTION_TIP = ethers.parseEther("0.0000001"); // 0.0000001 ETH
export const GAS_SHARE_BPS = 1000n; // 10%
export const BPS_DENOMINATOR = 10000n;

export function getDynamicTip(actionCount: number, estimatedGasFee: bigint): bigint {
  const gasShare = (estimatedGasFee * GAS_SHARE_BPS) / BPS_DENOMINATOR;
  const calculated = BASE_TIP + gasShare + PER_ACTION_TIP * BigInt(actionCount);
  if (calculated < MIN_TIP) {
    return MIN_TIP;
  }
  return calculated;
}

export async function getDynamicTipForBundle(
  provider: ethers.Provider,
  actionCount: number,
  estimatedGasLimit: bigint
): Promise<{ tip: bigint; gasFee: bigint; gasPrice: bigint }> {
  const feeData = await provider.getFeeData();
  const gasPrice = feeData.gasPrice ?? 0n;
  const gasFee = estimatedGasLimit * gasPrice;
  const tip = getDynamicTip(actionCount, gasFee);
  return { tip, gasFee, gasPrice };
}