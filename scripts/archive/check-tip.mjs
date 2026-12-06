import { ethers } from "ethers";

async function main() {
  const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
  const BUNDLER = "0x650c827e9bf04a911a3570d9e2f75a9276e8e42a";
  const OWNER_WALLET = "0xFF410D72e142293e052e0620e3a971B7dd5C2259";
  const TREASURY_WALLET = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";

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

  try {
    const treasuryData = await ethCall(BUNDLER, iface.encodeFunctionData("treasury", []));
    const [treasuryFromContract] = iface.decodeFunctionResult("treasury", treasuryData);
    console.log(`treasury (dari kontrak): ${treasuryFromContract}`);
    console.log(`treasury (dari lu): ${TREASURY_WALLET}`);
    if (treasuryFromContract.toLowerCase() === TREASURY_WALLET.toLowerCase()) {
      console.log(`Status: SAMA, kontrak udah pointing ke treasury yang bener`);
    } else {
      console.log(`Status: BEDA! Kontrak pointing ke ${treasuryFromContract}, tapi lu bilang treasury-nya ${TREASURY_WALLET}`);
      console.log(`TIP-nya mungkin masuk ke alamat yang di kontrak, bukan ke alamat yang lu kasih`);
    }
  } catch (e) {
    console.log(`treasury: function treasury() gak ada di kontrak, pake treasury dari lu aja: ${TREASURY_WALLET}`);
    console.log(`Error: ${e.message.slice(0, 100)}`);
  }

  const ownerData = await ethCall(BUNDLER, iface.encodeFunctionData("owner", []));
  const [owner] = iface.decodeFunctionResult("owner", ownerData);
  console.log(`owner: ${owner}`);

  const bundlerBalance = await getBalance(BUNDLER);
  console.log(`---`);
  console.log(`Bundler contract (0x650C...) balance: ${bundlerBalance.toString()} wei = ${ethers.formatEther(bundlerBalance)} ETH`);

  const treasuryBalance = await getBalance(TREASURY_WALLET);
  console.log(`Treasury wallet (0xaaa7...) balance: ${treasuryBalance.toString()} wei = ${ethers.formatEther(treasuryBalance)} ETH`);

  const ownerBalance = await getBalance(OWNER_WALLET);
  console.log(`Owner wallet (0xFF410...) balance: ${ownerBalance.toString()} wei = ${ethers.formatEther(ownerBalance)} ETH`);

  console.log(`---`);
  console.log(`Total TIP yang udah kekumpul = Treasury balance sekarang`);
  console.log(`Kalo Treasury masih 0 ETH, berarti TIP-nya belum masuk ke Treasury, masih nyangkut di Bundler contract atau di Owner wallet.`);
  console.log(`Kalo Bundler contract masih ada balance, berarti ada TIP yang belum di-withdraw ke Treasury.`);
  console.log(`Breakdown TIP kalo udah kekumpul: 20% Tim + Operational, 80% Treasury`);
  console.log(`20% dari Treasury balance = ${(Number(ethers.formatEther(treasuryBalance)) * 0.2).toFixed(6)} ETH`);
  console.log(`80% dari Treasury balance = ${(Number(ethers.formatEther(treasuryBalance)) * 0.8).toFixed(6)} ETH`);
}

main().catch((e) => { console.error(e); process.exit(1); });