import { ethers } from "ethers";

async function main() {
  const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
  const BUNDLER = "0x650c827e9bf04a911a3570d9e2f75a9276e8e42a";
  const DEPLOYER = "0xFF410D72e142293e052e0620e3a971B7dd5C2259";
  const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";

  const BUNDLER_ABI = [
    "event TipCollected(address indexed user, address indexed treasury, uint256 tip)",
    "event TipPaid(address indexed user, uint256 tip)",
    "event BundleExecuted(address indexed user, uint256 indexed bundleId, uint256 tip)",
    "event TipReceived(address indexed from, uint256 amount)"
  ];

  const iface = new ethers.Interface(BUNDLER_ABI);

  async function rpcCall(method, params) {
    const res = await fetch(RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
    });
    const json = await res.json();
    if (json.error) throw new Error(json.error.message);
    return json.result;
  }

  const latestHex = await rpcCall("eth_blockNumber", []);
  const latest = parseInt(latestHex, 16);
  console.log("Latest block: " + latest);
  console.log("Bundler: " + BUNDLER);
  console.log("Deployer Owner: " + DEPLOYER);
  console.log("Treasury: " + TREASURY);
  console.log("---");

  let totalTip = 0n;
  let totalBundle = 0;
  const eventNames = ["TipCollected", "TipPaid", "BundleExecuted", "TipReceived"];
  let foundEvent = null;

  for (const eventName of eventNames) {
    try {
      const topic0 = iface.getEvent(eventName).topicHash;
      console.log("Coba event: " + eventName + ", topic: " + topic0.slice(0, 18) + "...");
      const topicsArray = [];
      topicsArray.push(topic0);
      const filter = {};
      filter.fromBlock = "0x0";
      filter.toBlock = "latest";
      filter.address = BUNDLER;
      filter.topics = topicsArray;
      const logs = await rpcCall("eth_getLogs", [filter]);
      console.log("Ketemu " + logs.length + " log untuk event " + eventName);
      if (logs.length > 0) {
        foundEvent = eventName;
        for (const log of logs) {
          try {
            const parsed = iface.parseLog(log);
            const argsObj = {};
            for (const key of Object.keys(parsed.args)) {
              if (isNaN(Number(key))) {
                argsObj[key] = parsed.args[key].toString();
              }
            }
            console.log("Block " + parseInt(log.blockNumber, 16) + " | Tx " + log.transactionHash.slice(0, 18) + "... | " + parsed.name + " | " + JSON.stringify(argsObj));
            const args = parsed.args;
            let tipVal = 0n;
            if (args.tip !== undefined) tipVal = BigInt(args.tip.toString());
            else if (args.amount !== undefined) tipVal = BigInt(args.amount.toString());
            else if (args.tipAmount !== undefined) tipVal = BigInt(args.tipAmount.toString());
            totalTip = totalTip + tipVal;
            totalBundle = totalBundle + 1;
          } catch (e) {
            console.log("Gagal parse log: " + e.message.slice(0, 100));
          }
        }
        break;
      }
    } catch (e) {
      console.log("Event " + eventName + " gagal: " + e.message.slice(0, 100));
    }
  }

  if (!foundEvent) {
    console.log("---");
    console.log("Gak ketemu event TIP sama sekali di kontrak.");
    console.log("Kemungkinan nama event-nya beda, atau kontrak gak ngeluarin event buat TIP.");
    console.log("Cara lain yang paling akurat:");
    console.log("Buka https://sepolia.arbiscan.io/address/0xFF410D72e142293e052e0620e3a971B7dd5C2259#internaltx");
    console.log("Filter yang From = 0x650C... (Bundler), jumlahin semua Value-nya, itu total TIP-nya.");
  } else {
    console.log("---");
    console.log("Total bundle yang ke-detect: " + totalBundle);
    console.log("Total TIP yang masuk ke deployer: " + totalTip.toString() + " wei = " + ethers.formatEther(totalTip) + " ETH");
    console.log("Dalam rupiah (ETH Rp 28jt): Rp " + (Number(ethers.formatEther(totalTip)) * 28000000).toLocaleString("id-ID"));
    console.log("Breakdown: 20% Tim = " + ethers.formatEther(totalTip * 20n / 100n) + " ETH, 80% Treasury = " + ethers.formatEther(totalTip * 80n / 100n) + " ETH");
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
