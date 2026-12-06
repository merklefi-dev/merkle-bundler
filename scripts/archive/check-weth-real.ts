import { ethers } from "ethers";

async function main() {
  const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
  const provider = new ethers.JsonRpcProvider(RPC);

  const WALLET = "0xFF410D72e142293e052e0620e3a971B7dd5C2259";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const WETH_ABI = [
    "function balanceOf(address) external view returns (uint256)",
    "function symbol() external view returns (string)",
    "function name() external view returns (string)"
  ];

  const weth = new ethers.Contract(WETH, WETH_ABI, provider);
  const name = await weth.name();
  const symbol = await weth.symbol();
  const bal: bigint = await weth.balanceOf(WALLET);
  const ethBal = await provider.getBalance(WALLET);

  console.log("Token:", name, `(${symbol})`);
  console.log("Address:", WETH);
  console.log("Wallet:", WALLET);
  console.log("--- ON-CHAIN REAL ---");
  console.log("ETH:", ethers.formatEther(ethBal));
  console.log("WETH:", ethers.formatEther(bal));
  console.log("Total ETH + WETH (kalo WETH di-unwrap semua):", ethers.formatEther(ethBal + bal));
  if (bal === 0n) {
    console.log("WETH lu udah 0 beneran, yang 2.293 di Arbiscan itu duplikat tampilan doang, bukan saldo beneran");
  } else {
    console.log("WETH lu masih ada, masih bisa di-unwrap, run scripts/unwrap-all.ts lagi");
  }
}

main().catch((e) => { console.error(e); process.exit(1); });