import { ethers } from "ethers";

async function main() {
  const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");

  const txs = [
    ["Bundle 5", "[STRIPPED 66 bytes]"],
    ["Bundle 6", "[STRIPPED 66 bytes]"],
    ["Bundle 7", "[STRIPPED 66 bytes]"],
  ];

  for (const [name, hash] of txs) {
    const receipt = await provider.getTransactionReceipt(hash);
    const tx = await provider.getTransaction(hash);
    if (!receipt || !tx) {
      console.log(name, "not found");
      continue;
    }
    const gasUsed = receipt.gasUsed;
    const gasPrice = tx.gasPrice ?? 0n;
    const gasCost = gasUsed * gasPrice;
    console.log(`\n${name}: ${hash}`);
    console.log(`  Gas Used: ${gasUsed.toString()}`);
    console.log(`  Gas Price: ${ethers.formatUnits(gasPrice, "gwei")} gwei`);
    console.log(`  Gas Cost: ${ethers.formatEther(gasCost)} ETH`);
    console.log(`  Total (Gas + TIP 0.000005): ${ethers.formatEther(gasCost + ethers.parseEther("0.000005"))} ETH`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });