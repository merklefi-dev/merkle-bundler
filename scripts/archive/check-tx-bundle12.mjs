import { ethers } from "ethers";

async function main() {
  const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
  const TX_HASH = "0xbd6779c764aa3081b78d9a4242792a74c982f9debd8733c5ec4115f2eae87bc4";
  const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const OWNER = "0xFF410D72e142293e052e0620e3a971B7dd5C2259";

  const provider = new ethers.JsonRpcProvider(RPC);

  console.log("Tx Hash: " + TX_HASH);
  console.log("---");

  const tx = await provider.getTransaction(TX_HASH);
  if (!tx) {
    console.log("Tx gak ketemu, cek lagi hash-nya, mungkin belum ke-mining atau network-nya salah.");
    return;
  }
  console.log("From: " + tx.from);
  console.log("To: " + tx.to);
  console.log("Value (yang dikirim): " + ethers.formatEther(tx.value) + " ETH");
  console.log("Gas Limit: " + tx.gasLimit.toString());
  console.log("Gas Price: " + ethers.formatUnits(tx.gasPrice, "gwei") + " gwei");
  console.log("Block: " + tx.blockNumber);

  const receipt = await provider.getTransactionReceipt(TX_HASH);
  console.log("---");
  console.log("Status: " + receipt.status + " (1 = sukses, 0 = gagal)");
  console.log("Gas Used: " + receipt.gasUsed.toString());
  const gasUsed = receipt.gasUsed;
  const gasPrice = receipt.gasPrice || tx.gasPrice;
  const realGasFee = gasUsed * gasPrice;
  console.log("Real Gas Fee: " + ethers.formatEther(realGasFee) + " ETH = Rp " + (Number(ethers.formatEther(realGasFee)) * 28000000).toLocaleString("id-ID"));
  console.log("---");

  const tipValue = tx.value;
  console.log("Value yang dikirim (ini TIP-nya, soalnya Bundle 12 value = TIP doang): " + ethers.formatEther(tipValue) + " ETH");
  console.log("---");
  console.log("Breakdown TIP Bundle 12 (3 aksi):");
  console.log("BASE: 0.000001 ETH = Rp 28");
  console.log("perAction: 3 x 0.0000001 = 0.0000003 ETH = Rp 8,4");
  const baseVal = BigInt("1000000000000");
  const perActionVal = BigInt("300000000000");
  const gasShare = tipValue - baseVal - perActionVal;
  console.log("gasShare (TIP - BASE - perAction): " + ethers.formatEther(gasShare) + " ETH = Rp " + (Number(ethers.formatEther(gasShare)) * 28000000).toLocaleString("id-ID"));
  console.log("gasShare / Real Gas Fee: " + (Number(gasShare) / Number(realGasFee) * 100).toFixed(2) + "%");
  console.log("---");
  console.log("TIP vs Gas:");
  console.log("TIP: " + ethers.formatEther(tipValue) + " ETH");
  console.log("Gas: " + ethers.formatEther(realGasFee) + " ETH");
  console.log("TIP / Gas: " + (Number(tipValue) / Number(realGasFee) * 100).toFixed(2) + "%");
  console.log("---");
  console.log("Breakdown duit TIP-nya:");
  console.log("20% Tim + Operational: " + ethers.formatEther(tipValue * 20n / 100n) + " ETH");
  console.log("80% Treasury: " + ethers.formatEther(tipValue * 80n / 100n) + " ETH");
  console.log("Treasury yang harusnya nerima: " + TREASURY);
  console.log("Owner: " + OWNER);
  console.log("---");
  console.log("Cek di Arbiscan buat konfirmasi:");
  console.log("https://sepolia.arbiscan.io/tx/" + TX_HASH);
  console.log("Di tab Internal Transactions, harusnya ada Transfer " + ethers.formatEther(tipValue) + " ETH dari Bundler ke Treasury 0xaaa7...");
}

main().catch((e) => { console.error(e); process.exit(1); });