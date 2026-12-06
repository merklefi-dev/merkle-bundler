import { ethers } from "ethers";

async function main() {
  const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
  const BUNDLER = "0x650c827e9bf04a911a3570d9e2f75a9276e8e42a";
  const TREASURY_HARUSNYA = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const OWNER = "0xFF410D72e142293e052e0620e3a971B7dd5C2259";

  const BUNDLER_ABI = [
    "function treasury() external view returns (address)",
    "function owner() external view returns (address)",
    "function minTip() external view returns (uint256)",
    "function baseTip() external view returns (uint256)",
    "function perActionTip() external view returns (uint256)",
    "function gasShareBps() external view returns (uint256)"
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

  console.log(`Treasury yang harusnya: ${TREASURY_HARUSNYA}`);
  console.log(`Owner: ${OWNER}`);
  console.log(`---`);

  try {
    const treasuryData = await ethCall(BUNDLER, iface.encodeFunctionData("treasury", []));
    const [treasuryDiKontrak] = iface.decodeFunctionResult("treasury", treasuryData);
    console.log(`treasury() di kontrak: ${treasuryDiKontrak}`);
    if (treasuryDiKontrak.toLowerCase() === TREASURY_HARUSNYA.toLowerCase()) {
      console.log(`Status: BENER, kontrak udah pointing ke 0xaaa7...`);
    } else {
      console.log(`Status: SALAH! Kontrak pointing ke ${treasuryDiKontrak}, bukan ke 0xaaa7...`);
      console.log(`Ini yang bikin TIP-nya gak masuk ke 0xaaa7..., masuknya ke ${treasuryDiKontrak}`);
      const balSalah = await getBalance(treasuryDiKontrak);
      console.log(`Balance alamat yang salah itu: ${ethers.formatEther(balSalah)} ETH`);
      console.log(`Cek alamat itu di Arbiscan, TIP-nya kemungkinan numpuk di sana`);
    }
  } catch (e) {
    console.log(`treasury() GAGAL dibaca, function treasury() gak ada di kontrak!`);
    console.log(`Berarti kontrak gak punya variable treasury, TIP-nya langsung ke owner.`);
    console.log(`Error: ${e.message.slice(0, 200)}`);
  }

  const ownerData = await ethCall(BUNDLER, iface.encodeFunctionData("owner", []));
  const [ownerDiKontrak] = iface.decodeFunctionResult("owner", ownerData);
  console.log(`---`);
  console.log(`owner() di kontrak: ${ownerDiKontrak}`);

  const bundlerBal = await getBalance(BUNDLER);
  console.log(`Bundler contract balance: ${ethers.formatEther(bundlerBal)} ETH`);

  const treasuryBal = await getBalance(TREASURY_HARUSNYA);
  console.log(`Treasury 0xaaa7... balance: ${ethers.formatEther(treasuryBal)} ETH`);

  const ownerBal = await getBalance(OWNER);
  console.log(`Owner 0xFF410... balance: ${ethers.formatEther(ownerBal)} ETH`);
}

main().catch((e) => { console.error(e); process.exit(1); });