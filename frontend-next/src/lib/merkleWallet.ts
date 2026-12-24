import { ethers } from "ethers";

export const MERKLE_IMPL_V2 = "0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1";
export const CHAIN_ID = 421614;
const STORAGE_KEY = "merklefi_local_wallet_pk";
const LIST_KEY = "merklefi_local_wallets";
const ACTIVE_KEY = "merklefi_local_wallet_active";

export type LocalWalletEntry = {
  address: string;
  privateKey: string;
  label: string;
  createdAt: number;
};

function readList(): LocalWalletEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LIST_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (Array.isArray(list) && list.length) return list;
  } catch {}
  const legacy = localStorage.getItem(STORAGE_KEY);
  if (legacy) {
    try {
      const wallet = new ethers.Wallet(legacy);
      const migrated = [{ address: wallet.address, privateKey: wallet.privateKey, label: "Merkle Local Wallet", createdAt: Date.now() }];
      localStorage.setItem(LIST_KEY, JSON.stringify(migrated));
      localStorage.setItem(ACTIVE_KEY, wallet.address);
      return migrated;
    } catch {}
  }
  return [];
}

function writeList(list: LocalWalletEntry[], activeAddress: string) {
  localStorage.setItem(LIST_KEY, JSON.stringify(list));
  localStorage.setItem(ACTIVE_KEY, activeAddress);
  const active = list.find((w) => w.address.toLowerCase() === activeAddress.toLowerCase());
  if (active) localStorage.setItem(STORAGE_KEY, active.privateKey);
}

export function getLocalWallets(): LocalWalletEntry[] {
  return readList();
}

export function getActiveLocalWalletAddress(): string {
  if (typeof window === "undefined") return "";
  const list = readList();
  const active = localStorage.getItem(ACTIVE_KEY) || "";
  const found = list.find((w) => w.address.toLowerCase() === active.toLowerCase());
  return found ? found.address : list[0]?.address || "";
}

export function setActiveLocalWallet(address: string): ethers.Wallet | null {
  const list = readList();
  const entry = list.find((w) => w.address.toLowerCase() === address.toLowerCase());
  if (!entry) return null;
  writeList(list, entry.address);
  return new ethers.Wallet(entry.privateKey);
}

export function getLocalWallet(): ethers.Wallet | null {
  if (typeof window === "undefined") return null;
  const list = readList();
  if (!list.length) return null;
  const active = getActiveLocalWalletAddress();
  const entry = list.find((w) => w.address.toLowerCase() === active.toLowerCase()) || list[0];
  try {
    return new ethers.Wallet(entry.privateKey);
  } catch {
    return null;
  }
}

export function addLocalWallet(privateKey: string, label = "Merkle Local Wallet"): ethers.Wallet {
  const wallet = new ethers.Wallet(privateKey.trim());
  const list = readList();
  const existing = list.find((w) => w.address.toLowerCase() === wallet.address.toLowerCase());
  if (!existing) {
    list.push({ address: wallet.address, privateKey: wallet.privateKey, label, createdAt: Date.now() });
  }
  writeList(list, wallet.address);
  return wallet;
}

export function createLocalWallet(): ethers.Wallet {
  const wallet = ethers.Wallet.createRandom();
  return addLocalWallet(wallet.privateKey);
}

export function importLocalWallet(privateKey: string, label = "Merkle Local Wallet"): ethers.Wallet {
  return addLocalWallet(privateKey, label);
}

export function removeLocalWallet(address: string) {
  const list = readList().filter((w) => w.address.toLowerCase() !== address.toLowerCase());
  if (!list.length) {
    localStorage.removeItem(LIST_KEY);
    localStorage.removeItem(ACTIVE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  const active = getActiveLocalWalletAddress();
  writeList(list, list.some((w) => w.address.toLowerCase() === active.toLowerCase()) ? active : list[0].address);
}

export function clearLocalWallet() {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(LIST_KEY);
  localStorage.removeItem(ACTIVE_KEY);
}

export function signAuthorization(wallet: ethers.Wallet, nonce: number) {
  const authRlp = ethers.encodeRlp([
    ethers.toBeHex(CHAIN_ID),
    MERKLE_IMPL_V2,
    nonce === 0 ? "0x" : ethers.toBeHex(nonce),
  ]);
  const digest = ethers.keccak256(ethers.concat(["0x05", authRlp]));
  const sig = new ethers.SigningKey(wallet.privateKey).sign(digest);
  return {
    account: wallet.address,
    chainId: CHAIN_ID,
    impl: MERKLE_IMPL_V2,
    nonce,
    r: sig.r,
    s: sig.s,
    yParity: sig.v - 27,
  };
}

export async function signUserOp(
  wallet: ethers.Wallet,
  message: {
    sender: string;
    nonce: bigint;
    initCodeHash: string;
    callDataHash: string;
    accountGasLimits: string;
    preVerificationGas: bigint;
    gasFees: string;
    paymasterAndDataHash: string;
    entryPoint: string;
  }
): Promise<string> {
  return wallet.signTypedData(
    { name: "Merkle7702Account", version: "1", chainId: CHAIN_ID, verifyingContract: MERKLE_IMPL_V2 },
    { UserOperation: [
      { name: "sender", type: "address" },
      { name: "nonce", type: "uint256" },
      { name: "initCodeHash", type: "bytes32" },
      { name: "callDataHash", type: "bytes32" },
      { name: "accountGasLimits", type: "bytes32" },
      { name: "preVerificationGas", type: "uint256" },
      { name: "gasFees", type: "bytes32" },
      { name: "paymasterAndDataHash", type: "bytes32" },
      { name: "entryPoint", type: "address" },
    ] },
    message
  );
}
