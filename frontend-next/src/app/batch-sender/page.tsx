"use client";

import { useMemo, useState } from "react";
import { ethers } from "ethers";

const BATCH_SENDER = "0xb10980e37824B15Cda1e9287bc07DcD587546D37";
const ARBITRUM_SEPOLIA_CHAIN_ID = 421614;
const MAX_PER_CHUNK = 1000;

const BATCH_SENDER_ABI = [
  "function batchSend(address token, address[] recipients, uint256[] amounts) external",
];

const ERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
  "function decimals() external view returns (uint8)",
  "function symbol() external view returns (string)",
];

type ChunkStatus = "pending" | "running" | "done" | "failed";

type Chunk = {
  index: number;
  recipients: string[];
  status: ChunkStatus;
  hash: string;
};

function parseRecipients(raw: string): { valid: string[]; invalid: string[] } {
  const lines = raw
    .split(/[\n,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const valid: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    if (!ethers.isAddress(line)) {
      invalid.push(line);
      continue;
    }
    const checksummed = ethers.getAddress(line);
    if (seen.has(checksummed)) continue;
    seen.add(checksummed);
    valid.push(checksummed);
  }
  return { valid, invalid };
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

export default function BatchSenderPage() {
  const [tokenAddress, setTokenAddress] = useState("");
  const [amountPerRecipient, setAmountPerRecipient] = useState("");
  const [decimals, setDecimals] = useState("18");
  const [recipientsRaw, setRecipientsRaw] = useState("");
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [currentChunk, setCurrentChunk] = useState(-1);
  const [isRunning, setIsRunning] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [error, setError] = useState("");
  const [wallet, setWallet] = useState("");
  const [tokenSymbol, setTokenSymbol] = useState("");

  const parsed = useMemo(() => parseRecipients(recipientsRaw), [recipientsRaw]);
  const previewChunks = useMemo(
    () => chunkArray(parsed.valid, MAX_PER_CHUNK),
    [parsed.valid]
  );

  const totalAmount = useMemo(() => {
    if (!amountPerRecipient || Number.isNaN(Number(amountPerRecipient))) return "0";
    return (Number(amountPerRecipient) * parsed.valid.length).toString();
  }, [amountPerRecipient, parsed.valid.length]);

  async function connectWallet() {
    setError("");
    const eth = (window as unknown as { ethereum?: unknown }).ethereum;
    if (!eth) {
      setError("No wallet found. Install MetaMask first.");
      return;
    }
    const provider = new ethers.BrowserProvider(eth as ethers.Eip1193Provider);
    const network = await provider.getNetwork();
    if (Number(network.chainId) !== ARBITRUM_SEPOLIA_CHAIN_ID) {
      setError("Switch wallet to Arbitrum Sepolia (421614) first.");
      return;
    }
    const signer = await provider.getSigner();
    setWallet(await signer.getAddress());
  }

  async function loadTokenInfo() {
    if (!ethers.isAddress(tokenAddress)) return;
    try {
      const eth = (window as unknown as { ethereum?: unknown }).ethereum;
      if (!eth) return;
      const provider = new ethers.BrowserProvider(eth as ethers.Eip1193Provider);
      const token = new ethers.Contract(ethers.getAddress(tokenAddress), ERC20_ABI, provider);
      const [d, s] = await Promise.all([token.decimals(), token.symbol()]);
      setDecimals(String(d));
      setTokenSymbol(s);
    } catch {
      setTokenSymbol("");
    }
  }

  function buildChunks() {
    setError("");
    if (!ethers.isAddress(tokenAddress)) {
      setError("Token address is required. BatchSender is ERC20 only, ETH is not supported.");
      return;
    }
    if (parsed.valid.length === 0) {
      setError("Paste at least 1 valid recipient address.");
      return;
    }
    if (parsed.invalid.length > 0) {
      setError(`${parsed.invalid.length} invalid lines found. Fix them or remove them before sending.`);
      return;
    }
    if (!amountPerRecipient || Number(amountPerRecipient) <= 0) {
      setError("Amount per recipient must be greater than 0.");
      return;
    }
    setChunks(
      previewChunks.map((recipients, index) => ({
        index,
        recipients,
        status: "pending",
        hash: "",
      }))
    );
    setCurrentChunk(-1);
  }

  async function approveToken() {
    setError("");
    if (!ethers.isAddress(tokenAddress) || !amountPerRecipient || Number(amountPerRecipient) <= 0) {
      setError("Fill token address and amount first.");
      return;
    }
    const eth = (window as unknown as { ethereum?: unknown }).ethereum;
    if (!eth) {
      setError("No wallet found. Install MetaMask first.");
      return;
    }
    setIsApproving(true);
    try {
      const provider = new ethers.BrowserProvider(eth as ethers.Eip1193Provider);
      const signer = await provider.getSigner();
      const token = new ethers.Contract(ethers.getAddress(tokenAddress), ERC20_ABI, signer);
      const perRecipient = ethers.parseUnits(amountPerRecipient, Number(decimals));
      const total = perRecipient * BigInt(parsed.valid.length);
      const tx = await token.approve(BATCH_SENDER, total);
      await tx.wait();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Approve failed.";
      setError(message);
    } finally {
      setIsApproving(false);
    }
  }

  async function executeAll() {
    setError("");
    if (chunks.length === 0) {
      setError("Build chunks first.");
      return;
    }
    const eth = (window as unknown as { ethereum?: unknown }).ethereum;
    if (!eth) {
      setError("No wallet found. Install MetaMask first.");
      return;
    }
    setIsRunning(true);
    try {
      const provider = new ethers.BrowserProvider(eth as ethers.Eip1193Provider);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(BATCH_SENDER, BATCH_SENDER_ABI, signer);
      const perRecipient = ethers.parseUnits(amountPerRecipient, Number(decimals));
      for (let i = 0; i < chunks.length; i++) {
        setCurrentChunk(i);
        setChunks((prev) => prev.map((c) => (c.index === i ? { ...c, status: "running" } : c)));
        const amounts = chunks[i].recipients.map(() => perRecipient);
        const tx = await contract.batchSend(ethers.getAddress(tokenAddress), chunks[i].recipients, amounts);
        const receipt = await tx.wait();
        setChunks((prev) =>
          prev.map((c) => (c.index === i ? { ...c, status: "done", hash: receipt?.hash ?? tx.hash } : c))
        );
      }
      setCurrentChunk(-1);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Transaction failed.";
      setError(message);
      setChunks((prev) =>
        prev.map((c) => (c.index === currentChunk ? { ...c, status: "failed" } : c))
      );
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <main className="min-h-screen bg-black text-white">
      <div className="mx-auto max-w-3xl px-6 py-10">
        <p className="text-sm tracking-widest text-blue-400">MERKLEFI / TOOLS</p>
        <h1 className="mt-2 text-3xl font-bold">Batch Sender</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Send ERC20 to many addresses. Max {MAX_PER_CHUNK} addresses per chunk, auto-split into multiple chunks.
          Runs on Arbitrum Sepolia. ETH is not supported.
        </p>

        <div className="mt-6 flex items-center justify-between rounded-xl border border-zinc-800 p-4">
          <div>
            <p className="text-sm text-zinc-400">Wallet</p>
            <p className="font-mono text-sm">{wallet ? `${wallet.slice(0, 6)}...${wallet.slice(-4)}` : "Not connected"}</p>
          </div>
          <button
            onClick={connectWallet}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold hover:bg-blue-500"
          >
            {wallet ? "Connected" : "Connect Wallet"}
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <div>
            <label className="text-sm text-zinc-400">Token address (ERC20 only)</label>
            <input
              value={tokenAddress}
              onChange={(e) => setTokenAddress(e.target.value)}
              onBlur={loadTokenInfo}
              placeholder="0x..."
              className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono text-sm"
            />
            {tokenSymbol && <p className="mt-1 text-xs text-zinc-500">Token: {tokenSymbol} | Decimals auto-detected: {decimals}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-zinc-400">Amount per recipient</label>
              <input
                value={amountPerRecipient}
                onChange={(e) => setAmountPerRecipient(e.target.value)}
                placeholder="0.001"
                inputMode="decimal"
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-sm text-zinc-400">Token decimals</label>
              <input
                value={decimals}
                onChange={(e) => setDecimals(e.target.value)}
                placeholder="18"
                inputMode="numeric"
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-sm text-zinc-400">
              Recipient addresses (one per line, comma, or space)
            </label>
            <textarea
              value={recipientsRaw}
              onChange={(e) => setRecipientsRaw(e.target.value)}
              rows={8}
              placeholder={"0x...\n0x...\n0x..."}
              className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono text-sm"
            />
            <p className="mt-1 text-xs text-zinc-500">
              Valid: {parsed.valid.length} | Invalid: {parsed.invalid.length} | Chunks: {previewChunks.length} | Total to send: {totalAmount} {tokenSymbol}
            </p>
            {parsed.invalid.length > 0 && (
              <p className="mt-1 text-xs text-red-400">
                Invalid: {parsed.invalid.slice(0, 3).join(", ")}
                {parsed.invalid.length > 3 ? ` +${parsed.invalid.length - 3} more` : ""}
              </p>
            )}
          </div>

          <button
            onClick={buildChunks}
            className="w-full rounded-lg border border-zinc-700 px-4 py-2.5 text-sm font-semibold hover:bg-zinc-900"
          >
            Build Chunks ({previewChunks.length} chunks)
          </button>

          {chunks.length > 0 && (
            <div className="space-y-2">
              {chunks.map((chunk) => (
                <div key={chunk.index} className="flex items-center justify-between rounded-lg border border-zinc-800 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold">
                      Chunk {chunk.index + 1} — {chunk.recipients.length} addresses
                    </p>
                    <p className="text-xs text-zinc-500">
                      Status: {chunk.status}
                      {chunk.hash ? ` | ${chunk.hash.slice(0, 10)}...${chunk.hash.slice(-8)}` : ""}
                    </p>
                  </div>
                  <span
                    className={
                      chunk.status === "done"
                        ? "text-sm text-green-400"
                        : chunk.status === "failed"
                          ? "text-sm text-red-400"
                          : chunk.status === "running"
                            ? "text-sm text-blue-400"
                            : "text-sm text-zinc-500"
                    }
                  >
                    {chunk.status.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={approveToken}
            disabled={isApproving || chunks.length === 0}
            className="w-full rounded-lg border border-zinc-700 px-4 py-3 text-sm font-bold hover:bg-zinc-900 disabled:opacity-50"
          >
            {isApproving ? "Approving..." : `1. Approve ${totalAmount} ${tokenSymbol} to BatchSender`}
          </button>

          <button
            onClick={executeAll}
            disabled={isRunning || chunks.length === 0}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-bold hover:bg-blue-500 disabled:opacity-50"
          >
            {isRunning ? `Sending chunk ${currentChunk + 1} of ${chunks.length}...` : `2. Execute All (${chunks.length} chunks)`}
          </button>

          {error && (
            <p className="rounded-lg border border-red-900 bg-red-950/50 px-4 py-3 text-sm text-red-300">{error}</p>
          )}

          <p className="text-xs text-zinc-600">
            Contract: {BATCH_SENDER} | BatchSender on Arbitrum Sepolia. Approve ERC20 to BatchSender before sending.
          </p>
        </div>
      </div>
    </main>
  );
}