"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ethers } from "ethers";

const BATCH_SENDER = "0xb10980e37824B15Cda1e9287bc07DcD587546D37";
const ARBITRUM_SEPOLIA_CHAIN_ID = 421614;
const MAX_PER_CHUNK = 1000;
const FONT = "'Manrope', system-ui, -apple-system, 'Segoe UI', sans-serif";

const BATCH_SENDER_ABI = [
  "function batchSend(address token, address[] recipients, uint256[] amounts) external",
];

const ERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
  "function balanceOf(address owner) external view returns (uint256)",
  "function decimals() external view returns (uint8)",
  "function symbol() external view returns (string)",
];

type ChunkStatus = "pending" | "running" | "done" | "failed";
type Entry = { address: string; amount: string };
type Chunk = { index: number; entries: Entry[]; status: ChunkStatus; hash: string; gasEstimate: string };

function parseRecipients(raw: string): { valid: Entry[]; invalid: string[]; duplicates: number } {
  const valid: Entry[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  for (const rawLine of raw.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = line.split(/[,\s;]+/).filter(Boolean);
    const addr = parts[0] ?? "";
    const amount = parts[1] ?? "";
    if (!ethers.isAddress(addr)) { invalid.push(line); continue; }
    if (amount && (Number.isNaN(Number(amount)) || Number(amount) <= 0)) { invalid.push(line); continue; }
    const checksummed = ethers.getAddress(addr);
    if (seen.has(checksummed)) { duplicates++; continue; }
    seen.add(checksummed);
    valid.push({ address: checksummed, amount });
  }
  return { valid, invalid, duplicates };
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

const card: React.CSSProperties = { boxSizing: "border-box", border: "1px solid #E2E4E8", borderRadius: 24, padding: 24, background: "#FFFFFF" };
const label: React.CSSProperties = { fontSize: 14, fontWeight: 700, color: "#687487", display: "block", marginBottom: 8 };
const input: React.CSSProperties = { width: "100%", border: "1px solid #E2E4E8", borderRadius: 16, padding: "12px 16px", background: "#FFFFFF", color: "#0F2340", fontSize: 14, outline: "none", fontFamily: FONT, boxSizing: "border-box" };
const hint: React.CSSProperties = { marginTop: 8, fontSize: 12, fontWeight: 700, color: "#687487" };
const btnPrimary: React.CSSProperties = { boxSizing: "border-box", width: "100%", border: "none", borderRadius: 999, padding: "14px 16px", background: "#2561E5", color: "#FFFFFF", fontSize: 14, fontWeight: 800, fontFamily: FONT, cursor: "pointer" };
const btnGhost: React.CSSProperties = { boxSizing: "border-box", width: "100%", border: "1px solid #E2E4E8", borderRadius: 999, padding: "14px 16px", background: "#FFFFFF", color: "#0F2340", fontSize: 14, fontWeight: 800, fontFamily: FONT, cursor: "pointer" };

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
  const [tokenSymbol, setTokenSymbol] = useState(""); const [walletTokens, setWalletTokens] = useState<{ address: string; symbol: string; decimals: number; balance: string }[]>([]); const [loadingTokens, setLoadingTokens] = useState(false); const [tokenOpen, setTokenOpen] = useState(false); const [chainId, setChainId] = useState(ARBITRUM_SEPOLIA_CHAIN_ID);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [allowance, setAllowance] = useState<bigint | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (localStorage.getItem("merklefi_disconnected") === "1") return;
    const eth = (window as any).__merkleProvider || ((localStorage.getItem("merklefi_wallet_uuid") || localStorage.getItem("merklefi_wallet_rdns")) ? null : (window as any).ethereum); const onWallet = (e: Event) => { const d = (e as CustomEvent).detail; if (d) setWallet(d); }; window.addEventListener("merklefi:wallet", onWallet); if (eth) eth.request({ method: "eth_accounts" }).then((a: string[]) => { if (a[0]) { setWallet(a[0]); window.dispatchEvent(new CustomEvent("merklefi:wallet", { detail: a[0] })); } }).catch(() => {}); return () => window.removeEventListener("merklefi:wallet", onWallet);
  }, []);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const token = q.get("token");
    if (!token || !ethers.isAddress(token)) return;
    setTokenAddress(token);
    (async () => {
      try {
        const rpc = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
        const t = new ethers.Contract(token, ERC20_ABI, rpc);
        const [d, sym] = await Promise.all([t.decimals(), t.symbol()]);
        setDecimals(String(d));
        setTokenSymbol(sym);
      } catch {}
      if (q.get("holders") !== "1") return;
      try {
        const base = "https://arbitrum-sepolia.blockscout.com/api/v2/tokens/" + token + "/holders";
        const addrs: string[] = [];
        let url: string | null = base;
        while (url) {
          const res = await fetch(url);
          if (!res.ok) throw new Error("Explorer API error " + res.status);
          const data = await res.json();
          for (const item of data.items || []) {
            const a = String(item.address.hash);
            if (BigInt(item.value) > BigInt(0) && a.toLowerCase() !== "0x000000000000000000000000000000000000dead") addrs.push(a);
          }
          if (data.next_page_params) {
            const params = new URLSearchParams();
            for (const [k, v] of Object.entries(data.next_page_params)) if (v !== null && v !== undefined) params.set(k, String(v));
            url = base + "?" + params.toString();
          } else url = null;
        }
        setRecipientsRaw(addrs.join("\n"));
      } catch (e: any) { setError(e?.message || "Failed to load holders"); }
    })();
  }, []);

  const parsed = useMemo(() => parseRecipients(recipientsRaw), [recipientsRaw]);
  const previewChunks = useMemo(() => chunkArray(parsed.valid, MAX_PER_CHUNK), [parsed.valid]);
  const hasCustomAmounts = useMemo(() => parsed.valid.some((e) => e.amount), [parsed.valid]);
  const missingAmount = useMemo(
    () => parsed.valid.filter((e) => !e.amount && !amountPerRecipient).length,
    [parsed.valid, amountPerRecipient]
  );

  const totalWei = useMemo(() => {
    try {
      let sum = BigInt(0);
      for (const e of parsed.valid) {
        const amt = e.amount || amountPerRecipient;
        if (!amt) continue;
        sum += ethers.parseUnits(amt, Number(decimals));
      }
      return sum;
    } catch { return BigInt(0); }
  }, [parsed.valid, amountPerRecipient, decimals]);

  const totalAmount = useMemo(() => ethers.formatUnits(totalWei, Number(decimals)), [totalWei, decimals]);
  const insufficient = balance !== null && totalWei > balance;
  const needsApprove = allowance === null || allowance < totalWei;

  async function refreshBalance(owner: string, tokenAddr: string) {
    try {
      const rpc = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
      const t = new ethers.Contract(ethers.getAddress(tokenAddr), ERC20_ABI, rpc);
      const [bal, allow] = await Promise.all([t.balanceOf(owner), t.allowance(owner, BATCH_SENDER)]);
      setBalance(BigInt(bal));
      setAllowance(BigInt(allow));
    } catch { setBalance(null); setAllowance(null); }
  }

  useEffect(() => {
    if (wallet && ethers.isAddress(tokenAddress)) refreshBalance(wallet, tokenAddress);
  }, [wallet, tokenAddress]);

  useEffect(() => {
    setChainId(Number(localStorage.getItem("merklefi-chain") || ARBITRUM_SEPOLIA_CHAIN_ID));
    const onChain = (e: Event) => setChainId(Number((e as CustomEvent).detail));
    window.addEventListener("merklefi:chain", onChain);
    return () => window.removeEventListener("merklefi:chain", onChain);
  }, []);
  useEffect(() => {
    if (chainId !== ARBITRUM_SEPOLIA_CHAIN_ID) { setWalletTokens([]); setBalance(null); setAllowance(null); return; }
    if (!wallet) { setWalletTokens([]); return; }
    setLoadingTokens(true);
    fetch("https://arbitrum-sepolia.blockscout.com/api/v2/addresses/" + wallet + "/token-balances")
      .then((r) => r.json())
      .then((rows) => {
        const list = (Array.isArray(rows) ? rows : [])
          .filter((row: any) => row.token && ethers.isAddress((row.token.address || row.token.address_hash) || "") && BigInt(row.value || "0") > BigInt(0))
          .map((row: any) => ({ address: ethers.getAddress((row.token.address || row.token.address_hash)), symbol: row.token.symbol || "?", decimals: Number(row.token.decimals || 18), balance: ethers.formatUnits(BigInt(row.value), Number(row.token.decimals || 18)) }))
          .sort((a: any, b: any) => Number(b.balance) - Number(a.balance));
        setWalletTokens(list);
      })
      .catch(() => setWalletTokens([]))
      .finally(() => setLoadingTokens(false));
  }, [wallet, chainId]);
  async function connectWallet() {
    setError("");
    const eth = ((window as any).__merkleProvider || (window as any).ethereum);
    if (!eth) { setError("No wallet found. Install MetaMask first."); return; }
    await (eth as any).request({ method: "eth_requestAccounts" }); const provider = new ethers.BrowserProvider(eth as ethers.Eip1193Provider); const network = await provider.getNetwork();
    if (Number(network.chainId) !== ARBITRUM_SEPOLIA_CHAIN_ID) {
      setError("Switch wallet to Arbitrum Sepolia (421614) first.");
      return;
    }
    const signer = await provider.getSigner();
    const addr = await signer.getAddress(); localStorage.removeItem("merklefi_disconnected"); setWallet(addr); window.dispatchEvent(new CustomEvent("merklefi:wallet", { detail: addr }));
  }

  async function loadTokenInfo() {
    if (!ethers.isAddress(tokenAddress)) return;
    try {
      const rpc = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
      const token = new ethers.Contract(ethers.getAddress(tokenAddress), ERC20_ABI, rpc);
      const [d, s] = await Promise.all([token.decimals(), token.symbol()]);
      setDecimals(String(d));
      setTokenSymbol(s);
    } catch { setTokenSymbol(""); }
  }

  function importFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const lines = String(reader.result || "").split("\n").map((l) => l.trim()).filter((l) => l && !/^address/i.test(l));
      setRecipientsRaw(lines.join("\n"));
    };
    reader.readAsText(file);
  }

  function exportResults() {
    const rows = ["chunk,address,amount,status,tx_hash"];
    for (const c of chunks) for (const e of c.entries) {
      rows.push(`${c.index + 1},${e.address},${e.amount || amountPerRecipient},${c.status},${c.hash}`);
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "batch-sender-results.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function estimateChunkGas(entries: Entry[]): Promise<string> {
    try {
      const eth = ((window as any).__merkleProvider || (window as any).ethereum);
      if (!eth || !wallet) return "";
      const provider = new ethers.BrowserProvider(eth as ethers.Eip1193Provider);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(BATCH_SENDER, BATCH_SENDER_ABI, signer);
      const amounts = entries.map((e) => ethers.parseUnits(e.amount || amountPerRecipient, Number(decimals)));
      const gas = await contract.batchSend.estimateGas(ethers.getAddress(tokenAddress), entries.map((e) => e.address), amounts);
      const fee = await provider.getFeeData();
      const cost = gas * (fee.gasPrice ?? BigInt(0));
      const warn = gas > BigInt(30000000) ? " - WARNING: exceeds Arbitrum tx gas cap (~32M), split this chunk" : "";
      return `~${gas.toString()} gas (${ethers.formatEther(cost)} ETH)${warn}`;
    } catch (e: any) { return "estimate failed: " + (e?.shortMessage || e?.reason || "check allowance and balance"); }
  }

  async function buildChunks() {
    setError("");
    if (!ethers.isAddress(tokenAddress)) { setError("Token address is required. BatchSender is ERC20 only, ETH is not supported."); return; }
    if (parsed.valid.length === 0) { setError("Paste at least 1 valid recipient address."); return; }
    if (parsed.invalid.length > 0) { setError(`${parsed.invalid.length} invalid lines found. Fix them or remove them before sending.`); return; }
    if (missingAmount > 0) { setError(`${missingAmount} recipients have no amount. Fill amount per recipient or add amount per line.`); return; }
    if (insufficient) { setError("Insufficient token balance for total amount."); return; }
    const built: Chunk[] = previewChunks.map((entries, index) => ({ index, entries, status: "pending", hash: "", gasEstimate: "" }));
    setChunks(built);
    setCurrentChunk(-1);
    for (const c of built) {
      const est = await estimateChunkGas(c.entries);
      setChunks((prev) => prev.map((x) => (x.index === c.index ? { ...x, gasEstimate: est } : x)));
    }
  }

  async function ensureChain(eth: any): Promise<boolean> {
    const chainId = await eth.request({ method: "eth_chainId" });
    if (parseInt(chainId, 16) === ARBITRUM_SEPOLIA_CHAIN_ID) return true;
    try {
      await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x66eee" }] });
      return true;
    } catch {
      setError("Wrong network. Switch wallet to Arbitrum Sepolia (421614) first.");
      return false;
    }
  }
  async function approveToken() {
    setError("");
    if (!ethers.isAddress(tokenAddress) || totalWei === BigInt(0)) { setError("Fill token address and amount first."); return; }
    const eth = ((window as any).__merkleProvider || (window as any).ethereum);
    if (!eth) { setError("No wallet found. Install MetaMask first."); return; }
    if (!(await ensureChain(eth))) return;
    setIsApproving(true);
    try {
      const provider = new ethers.BrowserProvider(eth as ethers.Eip1193Provider);
      const signer = await provider.getSigner();
      const token = new ethers.Contract(ethers.getAddress(tokenAddress), ERC20_ABI, signer);
      const tx = await token.approve(BATCH_SENDER, totalWei);
      await tx.wait();
      if (wallet) refreshBalance(wallet, tokenAddress);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approve failed.");
    } finally { setIsApproving(false); }
  }

  async function executeAll() {
    setError("");
    if (chunks.length === 0) { setError("Build chunks first."); return; }
    const eth = ((window as any).__merkleProvider || (window as any).ethereum);
    if (!eth) { setError("No wallet found. Install MetaMask first."); return; }
    if (!(await ensureChain(eth))) return;
    setIsRunning(true);
    let active = -1;
    try {
      const provider = new ethers.BrowserProvider(eth as ethers.Eip1193Provider);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(BATCH_SENDER, BATCH_SENDER_ABI, signer);
      for (let i = 0; i < chunks.length; i++) {
        if (chunks[i].status === "done") continue;
        active = i;
        setCurrentChunk(i);
        setChunks((prev) => prev.map((c) => (c.index === i ? { ...c, status: "running" } : c)));
        const amounts = chunks[i].entries.map((e) => ethers.parseUnits(e.amount || amountPerRecipient, Number(decimals)));
        const tx = await contract.batchSend(ethers.getAddress(tokenAddress), chunks[i].entries.map((e) => e.address), amounts);
        const receipt = await tx.wait();
        setChunks((prev) => prev.map((c) => (c.index === i ? { ...c, status: "done", hash: receipt?.hash ?? tx.hash } : c)));
      }
      setCurrentChunk(-1);
      if (wallet) refreshBalance(wallet, tokenAddress);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transaction failed.");
      setChunks((prev) => prev.map((c) => (c.index === active ? { ...c, status: "failed" } : c)));
    } finally { setIsRunning(false); }
  }

  return (
    <main style={{ minHeight: "100vh", background: "#FDFBF6", color: "#0F2340", fontFamily: FONT }}>
      <div style={{ maxWidth: 768, margin: "0 auto", padding: "120px 24px 48px" }}>
        <p style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.18em", textTransform: "uppercase", color: "#2561E5", margin: 0 }}>MERKLEFI / TOOLS</p>
        <h1 style={{ marginTop: 12, fontSize: 36, fontWeight: 800 }}>Batch Sender</h1>
        <p style={{ marginTop: 8, lineHeight: 1.6, color: "#687487" }}>
          Send ERC20 to many addresses. Max {MAX_PER_CHUNK} addresses per chunk, auto-split into multiple chunks.
          Runs on Arbitrum Sepolia. ETH is not supported.
        </p>

        {chainId !== ARBITRUM_SEPOLIA_CHAIN_ID && (
          <p style={{ marginTop: 24, border: "1px solid #FDE68A", borderRadius: 16, background: "#FFFBEB", padding: "16px 20px", fontSize: 14, fontWeight: 700, color: "#92400E" }}>
            Batch Sender is only deployed on Arbitrum Sepolia. Switch network in the header to use it. Balances from other networks are not shown.
          </p>
        )}
        {!wallet && (
          <button onClick={connectWallet} style={{ ...btnPrimary, marginTop: 24 }}>Connect Wallet</button>
        )}
        <div style={{ ...card, marginTop: 24, display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <label style={label}>Your tokens</label>
            <button onClick={() => setTokenOpen(!tokenOpen)} style={{ ...input, display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", fontWeight: 700 }}>
              <span>{loadingTokens ? "Loading balances..." : tokenSymbol ? tokenSymbol + " - " + tokenAddress.slice(0, 6) + "..." + tokenAddress.slice(-4) : walletTokens.length ? "Select token (" + walletTokens.length + " found)" : wallet ? "No ERC20 balance found" : "Connect wallet first"}</span>
              <span>{tokenOpen ? "^" : "v"}</span>
            </button>
            {tokenOpen && walletTokens.length > 0 && (
              <div style={{ marginTop: 8, border: "1px solid #E2E4E8", borderRadius: 16, overflow: "hidden", maxHeight: 320, overflowY: "auto" }}>
                {walletTokens.map((t) => (
                  <button key={t.address} onClick={() => { setTokenAddress(t.address); setTokenSymbol(t.symbol); setDecimals(String(t.decimals)); setTokenOpen(false); }} style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", border: "none", borderBottom: "1px solid #F0F1F4", padding: "12px 16px", background: tokenAddress.toLowerCase() === t.address.toLowerCase() ? "#EFF4FF" : "#FFFFFF", color: "#0F2340", fontFamily: FONT, cursor: "pointer", textAlign: "left" }}>
                    <span>
                      <span style={{ display: "block", fontSize: 14, fontWeight: 800 }}>{t.symbol}</span>
                      <span style={{ display: "block", fontSize: 12, color: "#687487", fontFamily: "monospace" }}>{t.address.slice(0, 6)}...{t.address.slice(-4)}</span>
                    </span>
                    <span style={{ fontSize: 14, fontWeight: 800 }}>{Number(t.balance).toLocaleString(undefined, { maximumFractionDigits: 4 })}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label style={label}>Token address (ERC20 only)</label>
            <input value={tokenAddress} onChange={(e) => setTokenAddress(e.target.value)} onBlur={loadTokenInfo} placeholder="0x..." style={{ ...input, fontFamily: "monospace" }} />
            {tokenSymbol && <p style={hint}>Token: {tokenSymbol} | Decimals auto-detected: {decimals}</p>}
            {balance !== null && <p style={{ ...hint, color: insufficient ? "#B91C1C" : "#687487" }}>Balance: {ethers.formatUnits(balance, Number(decimals))} {tokenSymbol}{insufficient ? " | Insufficient for total" : ""}</p>}
          </div>

          <div style={{ display: "block" }}>
            <div>
              <label style={label}>Amount per recipient</label>
              <input value={amountPerRecipient} onChange={(e) => setAmountPerRecipient(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0.001" inputMode="decimal" style={input} />
              <p style={hint}>Used for lines without their own amount.</p>
            </div>
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <label style={label}>Recipients (one per line, optional amount: address,amount)</label>
              <button onClick={() => fileRef.current?.click()} style={{ border: "1px solid #E2E4E8", borderRadius: 999, padding: "6px 16px", background: "#FFFFFF", fontSize: 12, fontWeight: 800, fontFamily: FONT, cursor: "pointer" }}>
                Import CSV / TXT
              </button>
              <input ref={fileRef} type="file" accept=".csv,.txt" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = ""; }} />
            </div>
            <textarea value={recipientsRaw} onChange={(e) => setRecipientsRaw(e.target.value)} rows={8} placeholder={"0x...\n0x...,1.5\n0x..."} style={{ ...input, fontFamily: "monospace", resize: "vertical" }} />
            <p style={hint}>
              Valid: {parsed.valid.length} | Invalid: {parsed.invalid.length} | Duplicates skipped: {parsed.duplicates} | Chunks: {previewChunks.length} | Total to send: {totalAmount} {tokenSymbol}
              {hasCustomAmounts ? " | Custom amounts detected" : ""}
            </p>
            {parsed.invalid.length > 0 && (
              <p style={{ ...hint, color: "#B91C1C" }}>
                Invalid: {parsed.invalid.slice(0, 3).join(", ")}
                {parsed.invalid.length > 3 ? ` +${parsed.invalid.length - 3} more` : ""}
              </p>
            )}
          </div>

          <button onClick={buildChunks} style={btnGhost}>Build Chunks ({previewChunks.length} chunks)</button>

          {chunks.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {chunks.map((chunk) => (
                <div key={chunk.index} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", border: "1px solid #E2E4E8", borderRadius: 16, background: "#FFFFFF", padding: "16px 20px" }}>
                  <div>
                    <p style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>Chunk {chunk.index + 1} - {chunk.entries.length} addresses</p>
                    <p style={hint}>
                      Status: {chunk.status}
                      {chunk.gasEstimate ? ` | Gas: ${chunk.gasEstimate}` : ""}
                      {chunk.hash ? ` | ${chunk.hash.slice(0, 10)}...${chunk.hash.slice(-8)}` : ""}
                    </p>
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 800, color: chunk.status === "done" ? "#16A34A" : chunk.status === "failed" ? "#B91C1C" : chunk.status === "running" ? "#2561E5" : "#687487" }}>
                    {chunk.status.toUpperCase()}
                  </span>
                </div>
              ))}
              <button onClick={exportResults} style={{ ...btnGhost, padding: "10px 16px", fontSize: 12 }}>Export Results CSV</button>
            </div>
          )}

          <button onClick={approveToken} disabled={isApproving || chunks.length === 0 || !needsApprove} style={{ ...btnGhost, opacity: isApproving || chunks.length === 0 || !needsApprove ? 0.5 : 1 }}>
            {isApproving ? "Approving..." : needsApprove ? `1. Approve ${totalAmount} ${tokenSymbol} to BatchSender` : "1. Already Approved"}
          </button>

          <button onClick={executeAll} disabled={isRunning || chunks.length === 0 || insufficient} style={{ ...btnPrimary, opacity: isRunning || chunks.length === 0 || insufficient ? 0.5 : 1 }}>
            {isRunning ? `Sending chunk ${currentChunk + 1} of ${chunks.length}...` : `2. Execute All (${chunks.length} chunks)`}
          </button>

          {error && (
            <p style={{ border: "1px solid #FECACA", borderRadius: 16, background: "#FFFFFF", padding: "16px 20px", fontSize: 14, fontWeight: 700, color: "#B91C1C", margin: 0 }}>{error}</p>
          )}

          <p style={hint}>Contract: {BATCH_SENDER} | BatchSender on Arbitrum Sepolia. Approve ERC20 to BatchSender before sending.</p>
        </div>
      </div>
    </main>
  );
}













