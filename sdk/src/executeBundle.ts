import { ethers } from "ethers";
import { BUNDLER_V7 } from "./constants";

const BUNDLER_ABI = [
  "function previewDynamicTip(uint256 actionCount, uint256 estimatedGasFee) view returns (uint256)",
  "function previewBundleCost(uint256 actionCount, uint256 estimatedGasFee, uint256 createTokenCount) view returns (uint256 tip, uint256 factoryFees, uint256 total)",
  "function executeActions(tuple(uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer, uint256 estimatedGasFee) payable",
  "function createTokenFee() view returns (uint256)",
];

export async function executeBundle(
  signer: ethers.Signer,
  actions: any[],
  estimatedGasFee: bigint = 0n,
  extraEth: bigint = 0n
) {
  const bundler = new ethers.Contract(BUNDLER_V7, BUNDLER_ABI, signer);

  let userActionCount = 0;
  let createTokenCount = 0;
  for (const a of actions) {
    if (a.actionType !== 6) userActionCount++;
    if (a.actionType === 10) createTokenCount++;
  }

  const { tip, factoryFees } = await bundler.previewBundleCost(userActionCount, estimatedGasFee, createTokenCount);
  const valueToSend = BigInt(tip) + BigInt(factoryFees) + BigInt(extraEth);

  const tx = await bundler.executeActions(actions, true, ethers.ZeroAddress, estimatedGasFee, {
    value: valueToSend,
  });

  const receipt = await tx.wait();
  return { hash: tx.hash, receipt, tip: BigInt(tip), factoryFees: BigInt(factoryFees), valueSent: valueToSend };
}