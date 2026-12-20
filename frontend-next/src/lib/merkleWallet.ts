import { ethers } from "ethers";

export const MERKLE_IMPL_V2 = "0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1";
export const CHAIN_ID = 421614;
const STORAGE_KEY = "merklefi_local_wallet_pk";

export function getLocalWallet(): ethers.Wallet | null {
  if (typeof window === "undefined") return null;
  const pk = localStorage.getItem(STORAGE_KEY);
  if (!pk) return null;
  try {
    return new ethers.Wallet(pk);
  } catch {
    return null;
  }
}

export function createLocalWallet(): ethers.Wallet {
  const wallet = ethers.Wallet.createRandom();
  localStorage.setItem(STORAGE_KEY, wallet.privateKey);
  return new ethers.Wallet(wallet.privateKey);
}

export function importLocalWallet(privateKey: string): ethers.Wallet {
  const wallet = new ethers.Wallet(privateKey.trim());
  localStorage.setItem(STORAGE_KEY, wallet.privateKey);
  return wallet;
}

export function clearLocalWallet() {
  localStorage.removeItem(STORAGE_KEY);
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
