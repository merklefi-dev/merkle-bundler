import { ethers } from "ethers";
import dotenv from "dotenv";
dotenv.config();

async function main() {
  const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
  const BUNDLER = "0x650c827e9bf04a911a3570d9e2f75a9276e8e42a";
  const NEW_TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const PRIVATE_KEY = process.env.PRIVATE_KEY;

  if (!PRIVATE_KEY) {
    console.log("PRIVATE_KEY gak ketemu di .env, isi dulu PRIVATE_KEY=0x... di file .env");
    return;
  }

  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  console.log("Wallet yang manggil: " + wallet.address);
  console.log("Bundler: " + BUNDLER);
  console.log("New Treasury: " + NEW_TREASURY);
  console.log("---");

  const BUNDLER_ABI = [
    "function treasury() external view returns (address)",
    "function owner() external view returns (address)",
    "function setTreasury(address newTreasury) external",
    "function setTreasuryAddress(address newTreasury) external",
    "function updateTreasury(address newTreasury) external"
  ];

  const contract = new ethers.Contract(BUNDLER, BUNDLER_ABI, wallet);

  const owner = await contract.owner();
  console.log("owner() di kontrak: " + owner);
  if (owner.toLowerCase() !== wallet.address.toLowerCase()) {
    console.log("GAGAL: Wallet lu bukan owner, gak bisa ganti treasury. Harus pake wallet owner 0xFF410...");
    return;
  }

  let oldTreasury = "";
  try {
    oldTreasury = await contract.treasury();
    console.log("treasury() lama: " + oldTreasury);
  } catch (e) {
    console.log("treasury() gak bisa dibaca: " + e.message.slice(0, 100));
  }

  if (oldTreasury.toLowerCase() === NEW_TREASURY.toLowerCase()) {
    console.log("Udah bener, treasury-nya udah 0xaaa7..., gak usah diganti lagi.");
    return;
  }

  console.log("Coba panggil setTreasury...");
  let tx = null;
  let usedFunc = "";
  try {
    tx = await contract.setTreasury(NEW_TREASURY);
    usedFunc = "setTreasury";
  } catch (e1) {
    console.log("setTreasury gagal: " + e1.message.slice(0, 150));
    console.log("Coba setTreasuryAddress...");
    try {
      tx = await contract.setTreasuryAddress(NEW_TREASURY);
      usedFunc = "setTreasuryAddress";
    } catch (e2) {
      console.log("setTreasuryAddress gagal: " + e2.message.slice(0, 150));
      console.log("Coba updateTreasury...");
      try {
        tx = await contract.updateTreasury(NEW_TREASURY);
        usedFunc = "updateTreasury";
      } catch (e3) {
        console.log("updateTreasury gagal: " + e3.message.slice(0, 150));
        console.log("GAGAL TOTAL: Nama function-nya beda, cek di file contracts/MerkleBundlerV2.sol, cari function yang ada kata Treasury-nya, kirim ke gue nama-nya.");
        return;
      }
    }
  }

  console.log("Pake function: " + usedFunc);
  console.log("Tx hash: " + tx.hash);
  console.log("Tunggu konfirmasi...");
  const receipt = await tx.wait();
  console.log("Status: " + receipt.status + " (1 = sukses, 0 = gagal)");
  console.log("Block: " + receipt.blockNumber);

  const newTreasuryOnChain = await contract.treasury();
  console.log("---");
  console.log("treasury() baru di kontrak: " + newTreasuryOnChain);
  if (newTreasuryOnChain.toLowerCase() === NEW_TREASURY.toLowerCase()) {
    console.log("BERHASIL! Treasury udah keganti ke 0xaaa7..., TIP baru langsung masuk ke sana, gak kecampur lagi sama Owner.");
  } else {
    console.log("GAGAL: Treasury masih " + newTreasuryOnChain + ", bukan 0xaaa7...");
  }
}

main().catch((e) => { console.error(e); process.exit(1); });