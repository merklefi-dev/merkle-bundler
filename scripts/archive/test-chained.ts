import { getChainedSwapAmount, getMinAmountOut, getSlippageForPair } from "../sdk/chainedSwap";
import { ethers } from "ethers";

async function main() {
  const totalBalance = ethers.parseUnits("1500", 6);
  console.log("Total USDC from Swap 1:", ethers.formatUnits(totalBalance, 6));

  const cases = [
    { label: "25%", option: "25" as const },
    { label: "50%", option: "50" as const },
    { label: "75%", option: "75" as const },
    { label: "MAX", option: "MAX" as const },
    { label: "Custom 95% (max)", option: "CUSTOM" as const, customPercent: 95 },
    { label: "Custom 800 USDC fixed", option: "CUSTOM" as const, customAmount: ethers.parseUnits("800", 6) },
  ];

  for (const c of cases) {
    const amount = getChainedSwapAmount({
      option: c.option,
      customPercent: (c as any).customPercent,
      customAmount: (c as any).customAmount,
      totalBalance,
      estimatedSecondSwapBalance: totalBalance,
      slippageBps: 100,
    });
    const remainder = totalBalance - amount;
    console.log(`${c.label} -> Swap 2: ${ethers.formatUnits(amount, 6)} USDC | Sisa: ${ethers.formatUnits(remainder, 6)} USDC`);
  }

  const estimate = ethers.parseUnits("0.048", 6);
  const slippage = getSlippageForPair("USDC", "NVDAx");
  const minOut = getMinAmountOut(estimate, slippage);
  console.log("\nSlippage USDC/NVDAx:", slippage, "bps =", slippage / 100, "%");
  console.log("Estimate NVDAx:", ethers.formatUnits(estimate, 6));
  console.log("MinOut (estimate - slippage):", ethers.formatUnits(minOut, 6));
  console.log("\nTarget: 1 WETH -> 1500 USDC -> 800 USDC -> NVDAx, remainder ~700 USDC, no dust");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

