import { ethers } from "ethers";

async function main() {
  const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
  const BUNDLER = "0x650c827e9bf04a911a3570d9e2f75a9276e8e42a";
  const OWNER_WALLET = "0xFF410D72e142293e052e0620e3a971B7dd5C2259";

  const BUNDLER_ABI = [
    "function minTip() external view returns (uint256)",
    "function baseTip() external view returns (uint256)",
    "function perActionTip() external view returns (uint256)",
    "function gasShareBps() external view returns (uint256)",
    "function treasury() external view returns (address)",
    "function owner() external view returns (address)"
  ];

  const iface = new ethers.Interface(BUNDLER_ABI);

  async function ethCall(to, data) {
    const res = await fetch(RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to, data }, "latest"] })
    });
    const json = await res.json();
    if (json.error) throw new Error(json.error.message);
    return json.result;
  }

  async function getBalance(addr) {
    const res = await fetch(RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getBalance", params: [addr, "latest"] })
    });
    const json = await res.json();
    return BigInt(json.result);
  }

  let treasuryAddr = OWNER_WALLET;
  try {
    const treasuryData = await ethCall(BUNDLER, iface.encodeFunctionData("treasury", []));
    const [treasury] = iface.decodeFunctionResult("treasury", treasuryData);
    treasuryAddr = treasury;
    console.log(`treasury (dari kontrak): ${treasuryAddr}`);
  } catch (e) {
    console.log(`treasury: function treasury() gak ada di kontrak, pake owner wallet aja: ${OWNER_WALLET}`);
    console.log(`Error: ${e.message.slice(0, 100)}`);
  }

  const ownerData = await ethCall(BUNDLER, iface.encodeFunctionData("owner", []));
  const [owner] = iface.decodeFunctionResult("owner", ownerData);
  console.log(`owner: ${owner}`);

  const bundlerBalance = await getBalance(BUNDLER);
  console.log(`---`);
  console.log(`Bundler contract balance: ${bundlerBalance.toString()} wei = ${ethers.formatEther(bundlerBalance)} ETH`);

  const treasuryBalance = await getBalance(treasuryAddr);
  console.log(`Treasury wallet balance: ${treasuryBalance.toString()} wei = ${ethers.formatEther(treasuryBalance)} ETH`);

  const ownerBalance = await getBalance(OWNER_WALLET);
  if (treasuryAddr.toLowerCase() !== OWNER_WALLET.toLowerCase()) {
    console.log(`Owner wallet balance: ${ownerBalance.toString()} wei = ${ethers.formatEther(ownerBalance)} ETH`);
  }

  console.log(`---`);
  console.log(`Total TIP yang udah kekumpul itu yang di Treasury wallet, bukan di Bundler contract.`);
  console.log(`Kalo Treasury = Owner wallet, berarti total TIP-nya = balance Treasury wallet itu (dikurangin ETH awal lu).`);
  console.log(`Kalo Bundler contract masih ada balance, berarti ada TIP yang belum di-withdraw ke Treasury.`);
  console.log(`Rumus kasar: TIP kekumpul = Treasury balance sekarang - ETH awal lu (10.195 ETH awal) + yang udah lu pake.`);
  console.log(`Buat yang akurat, kita harus baca event TipCollected / BundleExecuted di kontrak, itu besok kita bikinin di PR 1.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
