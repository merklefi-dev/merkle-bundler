import { ethers } from "ethers";
import { BUNDLER_V4, TIP, MAX_ACTIONS_PER_BUNDLE } from "./constants";
import type { BundleAction, BundleResult } from "./types";

const BUNDLER_ABI = [
  "function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) external payable",
];

export async function executeBundle(
  signer: any,
  actions: BundleAction[]
): Promise<BundleResult> {
  if (actions.length === 0) throw new Error("Bundle is empty");
  if (actions.length > MAX_ACTIONS_PER_BUNDLE) throw new Error("Max 5 actions per bundle");
  const bundler = new ethers.Contract(BUNDLER_V4, BUNDLER_ABI, signer);
  const tx = await bundler.executeActions(actions, true, ethers.ZeroAddress, { value: TIP });
  const receipt = await tx.wait();
  console.log("Bundle executed:", receipt.hash);
  return { hash: receipt.hash };
}

export async function createBundle(actions: BundleAction[]): Promise<BundleAction[]> {
  if (actions.length > MAX_ACTIONS_PER_BUNDLE) throw new Error("Max 5 actions per bundle");
  return actions;
}