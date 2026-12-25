import { ethers } from "ethers";
import { CHAIN_ID } from "./chain";

export const MERKLE_IMPL_V2 = "0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1";
export 
const LEGACY_PK_KEY = "merklefi_local_wallet_pk";
const LEGACY_LIST_KEY = "merklefi_local_wallets";
const META_KEY = "merklefi_local_wallets_v2";
const VAULT_KEY = "merklefi_local_vault";
const ACTIVE_KEY = "merklefi_local_wallet_active";
const PBKDF2_ITERATIONS = 310000;

export type LocalWalletEntry = {
  address: string;
  label: string;
  createdAt: number;
};

type VaultBlob = { v: 1; salt: string; iv: string; data: string };

let unlockedKeys: Record<string, string> | null = null;
let vaultKey: CryptoKey | null = null;
let vaultSalt: Uint8Array | null = null;

function b64(bytes: Uint8Array): string {
  let s = "";
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s);
}

function unb64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function persistVault() {
  if (!unlockedKeys || !vaultKey || !vaultSalt) throw new Error("Local wallet is locked");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(unlockedKeys));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, vaultKey, plain as BufferSource));
  const blob: VaultBlob = { v: 1, salt: b64(vaultSalt), iv: b64(iv), data: b64(cipher) };
  localStorage.setItem(VAULT_KEY, JSON.stringify(blob));
}

function legacyEntries(): (LocalWalletEntry & { privateKey: string })[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LEGACY_LIST_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (Array.isArray(list) && list.length) return list;
  } catch {}
  const legacy = localStorage.getItem(LEGACY_PK_KEY);
  if (legacy) {
    try {
      const wallet = new ethers.Wallet(legacy);
      return [{ address: wallet.address, privateKey: wallet.privateKey, label: "Merkle Local Wallet", createdAt: Date.now() }];
    } catch {}
  }
  return [];
}

function readMeta(): LocalWalletEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(META_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (Array.isArray(list) && list.length) return list;
  } catch {}
  return legacyEntries().map(({ address, label, createdAt }) => ({ address, label, createdAt }));
}

function writeMeta(list: LocalWalletEntry[], activeAddress: string) {
  localStorage.setItem(META_KEY, JSON.stringify(list));
  localStorage.setItem(ACTIVE_KEY, activeAddress);
}

export function hasLocalVault(): boolean {
  return typeof window !== "undefined" && !!localStorage.getItem(VAULT_KEY);
}

export function hasLegacyPlaintext(): boolean {
  return legacyEntries().length > 0 && !hasLocalVault();
}

export function isLocalWalletUnlocked(): boolean {
  return unlockedKeys !== null;
}

export function lockLocalWallet() {
  unlockedKeys = null;
  vaultKey = null;
  vaultSalt = null;
}

export async function setupLocalVault(password: string): Promise<void> {
  if (password.length < 8) throw new Error("Password must be at least 8 characters");
  const legacy = legacyEntries();
  unlockedKeys = {};
  for (const e of legacy) unlockedKeys[e.address.toLowerCase()] = e.privateKey;
  vaultSalt = crypto.getRandomValues(new Uint8Array(16));
  vaultKey = await deriveKey(password, vaultSalt);
  await persistVault();
  const meta = legacy.map(({ address, label, createdAt }) => ({ address, label, createdAt }));
  const active = localStorage.getItem(ACTIVE_KEY) || meta[0]?.address || "";
  writeMeta(meta, active);
  localStorage.removeItem(LEGACY_LIST_KEY);
  localStorage.removeItem(LEGACY_PK_KEY);
}

export async function unlockLocalWallet(password: string): Promise<boolean> {
  const raw = localStorage.getItem(VAULT_KEY);
  if (!raw) return false;
  try {
    const blob = JSON.parse(raw) as VaultBlob;
    const salt = unb64(blob.salt);
    const key = await deriveKey(password, salt);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: unb64(blob.iv) as BufferSource },
      key,
      unb64(blob.data) as BufferSource
    );
    unlockedKeys = JSON.parse(new TextDecoder().decode(plain));
    vaultKey = key;
    vaultSalt = salt;
    return true;
  } catch {
    return false;
  }
}

export function getLocalWallets(): LocalWalletEntry[] {
  return readMeta();
}

export function getActiveLocalWalletAddress(): string {
  if (typeof window === "undefined") return "";
  const list = readMeta();
  const active = localStorage.getItem(ACTIVE_KEY) || "";
  const found = list.find((w) => w.address.toLowerCase() === active.toLowerCase());
  return found ? found.address : list[0]?.address || "";
}

export function setActiveLocalWallet(address: string): ethers.Wallet | null {
  const list = readMeta();
  const entry = list.find((w) => w.address.toLowerCase() === address.toLowerCase());
  if (!entry) return null;
  writeMeta(list, entry.address);
  const pk = unlockedKeys?.[entry.address.toLowerCase()];
  return pk ? new ethers.Wallet(pk) : null;
}

export function getLocalWallet(): ethers.Wallet | null {
  if (typeof window === "undefined" || !unlockedKeys) return null;
  const active = getActiveLocalWalletAddress();
  const pk = unlockedKeys[active.toLowerCase()];
  if (!pk) return null;
  try {
    return new ethers.Wallet(pk);
  } catch {
    return null;
  }
}

export function getLocalWalletPrivateKey(address: string): string | null { return unlockedKeys?.[address.toLowerCase()] || null; }

export async function addLocalWallet(privateKey: string, label = "Merkle Local Wallet"): Promise<ethers.Wallet> {
  if (!unlockedKeys) throw new Error("Local wallet is locked");
  const wallet = new ethers.Wallet(privateKey.trim());
  const list = readMeta();
  if (!list.some((w) => w.address.toLowerCase() === wallet.address.toLowerCase())) {
    list.push({ address: wallet.address, label, createdAt: Date.now() });
  }
  unlockedKeys[wallet.address.toLowerCase()] = wallet.privateKey;
  await persistVault();
  writeMeta(list, wallet.address);
  return wallet;
}

export async function createLocalWallet(): Promise<ethers.Wallet> {
  return addLocalWallet(ethers.Wallet.createRandom().privateKey);
}

export async function importLocalWallet(privateKey: string, label = "Merkle Local Wallet"): Promise<ethers.Wallet> {
  return addLocalWallet(privateKey, label);
}

export async function removeLocalWallet(address: string) {
  const list = readMeta().filter((w) => w.address.toLowerCase() !== address.toLowerCase());
  if (unlockedKeys) delete unlockedKeys[address.toLowerCase()];
  if (!list.length) {
    localStorage.removeItem(META_KEY);
    localStorage.removeItem(ACTIVE_KEY);
    localStorage.removeItem(VAULT_KEY);
    lockLocalWallet();
    return;
  }
  await persistVault();
  const active = getActiveLocalWalletAddress();
  writeMeta(list, list.some((w) => w.address.toLowerCase() === active.toLowerCase()) ? active : list[0].address);
}

export function clearLocalWallet() {
  localStorage.removeItem(LEGACY_PK_KEY);
  localStorage.removeItem(LEGACY_LIST_KEY);
  localStorage.removeItem(META_KEY);
  localStorage.removeItem(VAULT_KEY);
  localStorage.removeItem(ACTIVE_KEY);
  lockLocalWallet();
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