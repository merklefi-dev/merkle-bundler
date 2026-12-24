"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ethers } from "ethers";

const BATCH_SENDER = "0xf36C746870e188a6F2CEB4F2eed0c4d9f1bF57b8";
const FEE_PER_RECIPIENT = ethers.parseEther("0.000005");
const ARBITRUM_SEPOLIA_CHAIN_ID = 421614;
const MAX_PER_CHUNK = 1000;
const FONT = "'Manrope', system-ui, -apple-system, 'Segoe UI', sans-serif";

const BATCH_SENDER_ABI = [
  "function batchSend(address token, address[] recipients, uint256[] amounts) external payable",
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

const card: React.CSSProperties = { boxSizing: "border-box", border: "1px solid #E4E7ED", borderRadius: 20, padding: 28, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(15,35,64,.04), 0 12px 32px rgba(15,35,64,.07)" };
const label: React.CSSProperties = { fontSize: 13, fontWeight: 800, color: "#0F2340", display: "block", marginBottom: 8, letterSpacing: "0.01em" };
const input: React.CSSProperties = { boxSizing: "border-box", width: "100%", border: "1px solid #E4E7ED", borderRadius: 14, padding: "13px 16px", background: "#FFFFFF", fontSize: 14.5, color: "#0F2340", outline: "none" };
const hint: React.CSSProperties = { marginTop: 7, fontSize: 12.5, fontWeight: 600, color: "#8A97AB", lineHeight: 1.5 };
const btnPrimary: React.CSSProperties = { boxSizing: "border-box", width: "100%", border: "1px solid #2561E5", borderRadius: 14, padding: "14px 22px", background: "#2561E5", color: "#FFFFFF", fontSize: 15, fontWeight: 800, cursor: "pointer", boxShadow: "0 8px 20px rgba(37,97,229,.25)" };
const btnGhost: React.CSSProperties = { boxSizing: "border-box", width: "100%", border: "1px solid #E4E7ED", borderRadius: 14, padding: "13px 20px", background: "#FFFFFF", color: "#0F2340", fontSize: 14.5, fontWeight: 800, cursor: "pointer" };
const icoWrap: React.CSSProperties = { width: 34, height: 34, borderRadius: 999, border: "1px solid #E4E7ED", background: "#FFFFFF", display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "none" };
function Ico({ children }: { children: React.ReactNode }) { return (<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#2561E5" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">{children}</svg>); }
const IcoCoin = () => (<Ico><circle cx="12" cy="12" r="9" /><path d="M15.5 9.2c-.7-.9-2-1.4-3.5-1.4-2 0-3.5 1-3.5 2.4 0 3.4 7 1.8 7 4.6 0 1.4-1.6 2.4-3.5 2.4-1.6 0-3-.6-3.7-1.6" /><path d="M12 5.5v13" /></Ico>);
const IcoList = () => (<Ico><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></Ico>);
const IcoSend = () => (<Ico><path d="M21 3 10.5 13.5" /><path d="M21 3 14 21l-3.5-7.5L3 10Z" /></Ico>);
const IcoUpload = () => (<Ico><path d="M12 16V4" /><path d="m6 10 6-6 6 6" /><path d="M4 20h16" /></Ico>);
const IcoGrid = () => (<Ico><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></Ico>);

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
      const gas = await contract.batchSend.estimateGas(ethers.getAddress(tokenAddress), entries.map((e) => e.address), amounts, { value: FEE_PER_RECIPIENT * BigInt(entries.length) });
      const fee = await provider.getFeeData();
      const cost = gas * (fee.gasPrice ?? BigInt(0));
      const warn = gas > BigInt(30000000) ? " - WARNING: exceeds Arbitrum tx gas cap (~32M), split this chunk" : "";
      return `~${gas.toString()} gas (${ethers.formatEther(cost)} ETH) + protocol fee ${ethers.formatEther(FEE_PER_RECIPIENT * BigInt(entries.length))} ETH${warn}`;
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
        const tx = await contract.batchSend(ethers.getAddress(tokenAddress), chunks[i].entries.map((e) => e.address), amounts, { value: FEE_PER_RECIPIENT * BigInt(chunks[i].entries.length) });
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
      <div style={{ maxWidth: 820, margin: "0 auto", padding: "120px 24px 72px" }}>
        <p className="mf-eyebrow">MERKLEFI / TOOLS</p>
        <h1 className="mf-page-title">Batch Sender</h1>
        <p className="mf-page-sub">
          Send ERC20 to many addresses. Max {MAX_PER_CHUNK} addresses per chunk, auto-split into multiple chunks. Runs on Arbitrum Sepolia. ETH is not supported.
        </p>

        <div className="mf-tabs" style={{ marginTop: 28 }}>
          <button className="mf-tab active">Direct<span style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#5B6B82", marginTop: 3 }}>Tokens arrive instantly</span></button>
          <button className="mf-tab" disabled style={{ opacity: 0.55, cursor: "not-allowed" }}>Merkle<span style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#8A97AB", marginTop: 3 }}>Recipients claim - Soon</span></button>
        </div>

        {chainId !== ARBITRUM_SEPOLIA_CHAIN_ID && (
          <p style={{ marginTop: 20, border: "1px solid #F3DFA7", borderRadius: 14, background: "#FBF3DF", padding: "15px 18px", fontSize: 14, fontWeight: 700, color: "#8A5A12", lineHeight: 1.55 }}>
            Batch Sender is only deployed on Arbitrum Sepolia. Switch network in the header to use it.
          </p>
        )}
        {!wallet && (
          <button onClick={connectWallet} style={{ ...btnPrimary, marginTop: 20 }}>Connect Wallet</button>
        )}

        <div className="mf-card" style={{ marginTop: 20, padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "26px 28px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
              <span style={{ width: 40, height: 40, borderRadius: 999, border: "1px solid #E4E7ED", background: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 800, flex: "none" }}><IcoCoin /></span>
              <span style={{ fontSize: 19, fontWeight: 800, letterSpacing: "-0.01em" }}>Choose token</span><span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: "#8A97AB" }}>ERC20 only</span>
            </div>
            <label style={label}>{"\u25C9"} Your tokens</label>
            <button onClick={() => setTokenOpen(!tokenOpen)} style={{ ...input, display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", fontWeight: 800, padding: "15px 16px" }}>
              <span>{loadingTokens ? "Loading balances..." : tokenSymbol ? tokenSymbol + " - " + tokenAddress.slice(0, 6) + "..." + tokenAddress.slice(-4) : walletTokens.length ? "Select token (" + walletTokens.length + " found)" : wallet ? "No ERC20 balance found" : "Connect wallet first"}</span>
              <span style={{ color: "#2561E5" }}>{tokenOpen ? "\u25B2" : "\u25BC"}</span>
            </button>
            {tokenOpen && walletTokens.length > 0 && (
              <div style={{ marginTop: 8, border: "1px solid #E4E7ED", borderRadius: 14, overflow: "hidden", maxHeight: 320, overflowY: "auto" }}>
                {walletTokens.map((t) => (
                  <button key={t.address} onClick={() => { setTokenAddress(t.address); setTokenSymbol(t.symbol); setDecimals(String(t.decimals)); setTokenOpen(false); }} style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", border: "none", borderBottom: "1px solid #EEF0F4", padding: "13px 16px", background: tokenAddress.toLowerCase() === t.address.toLowerCase() ? "#EEF3FE" : "#FFFFFF", color: "#0F2340", fontFamily: FONT, cursor: "pointer", textAlign: "left" }}>
                    <span>
                      <span style={{ display: "block", fontSize: 14.5, fontWeight: 800 }}>{t.symbol}</span>
                      <span style={{ display: "block", fontSize: 12, color: "#8A97AB", fontFamily: "monospace" }}>{t.address.slice(0, 6)}...{t.address.slice(-4)}</span>
                    </span>
                    <span style={{ fontSize: 14.5, fontWeight: 800 }}>{Number(t.balance).toLocaleString(undefined, { maximumFractionDigits: 4 })}</span>
                  </button>
                ))}
              </div>
            )}
            <div style={{ marginTop: 18 }}>
              <label style={label}>{"\u2316"} Token address</label>
              <input value={tokenAddress} onChange={(e) => setTokenAddress(e.target.value)} onBlur={loadTokenInfo} placeholder="0x..." style={{ ...input, fontFamily: "monospace", padding: "15px 16px" }} />
              {tokenSymbol && <p style={hint}>Token: {tokenSymbol} | Decimals auto-detected: {decimals}</p>}
              {balance !== null && <p style={{ ...hint, color: insufficient ? "#D64545" : "#0E9F6E", fontWeight: 800, fontSize: 13.5 }}>Balance: {ethers.formatUnits(balance, Number(decimals))} {tokenSymbol}{insufficient ? " | Insufficient for total" : ""}</p>}
            </div>
          </div>

          <div style={{ height: 1, background: "#EEF0F4" }} />

          <div style={{ padding: "26px 28px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
              <span style={{ width: 40, height: 40, borderRadius: 999, border: "1px solid #E4E7ED", background: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 800, flex: "none" }}><IcoList /></span>
              <span style={{ fontSize: 19, fontWeight: 800, letterSpacing: "-0.01em" }}>Add recipients</span><span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: "#8A97AB" }}>Max 1000 per chunk</span>
            </div>
            <label style={label}>{"\u2261"} Amount per recipient</label>
            <input value={amountPerRecipient} onChange={(e) => setAmountPerRecipient(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0.001" inputMode="decimal" style={{ ...input, padding: "15px 16px", fontSize: 16, fontWeight: 700 }} />
            <p style={hint}>Used for lines without their own amount.</p>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 20 }}>
              <label style={{ ...label, marginBottom: 0 }}>{"\u2630"} Recipient list</label>
              <button onClick={() => fileRef.current?.click()} style={{ border: "1px solid #E4E7ED", borderRadius: 999, padding: "7px 16px", background: "#FFFFFF", fontSize: 12.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer", color: "#2561E5" }}>
                {"\u2191"} Import CSV / TXT
              </button>
              <input ref={fileRef} type="file" accept=".csv,.txt" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = ""; }} />
            </div>
            <textarea value={recipientsRaw} onChange={(e) => setRecipientsRaw(e.target.value)} rows={9} placeholder={"0x...\n0x...,1.5\n0x..."} style={{ ...input, fontFamily: "monospace", resize: "vertical", lineHeight: 1.65, marginTop: 10 }} />
            <p style={hint}>One address per line. Optional amount per line: address,amount{hasCustomAmounts ? " | Custom amounts detected" : ""}</p>
            {parsed.invalid.length > 0 && (
              <p style={{ ...hint, color: "#D64545", fontWeight: 800 }}>
                Invalid: {parsed.invalid.slice(0, 3).join(", ")}
                {parsed.invalid.length > 3 ? ` +${parsed.invalid.length - 3} more` : ""}
              </p>
            )}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginTop: 20 }}>
              <div className="mf-stat"><div className="mf-stat-label">Valid</div><div className="mf-stat-value">{parsed.valid.length}</div></div>
              <div className="mf-stat"><div className="mf-stat-label">Invalid</div><div className="mf-stat-value" style={{ color: parsed.invalid.length ? "#D64545" : undefined }}>{parsed.invalid.length}</div></div>
              <div className="mf-stat"><div className="mf-stat-label">Duplicates</div><div className="mf-stat-value">{parsed.duplicates}</div></div>
              <div className="mf-stat"><div className="mf-stat-label">Chunks</div><div className="mf-stat-value">{previewChunks.length}</div></div>
            </div>
            <div className="mf-stat" style={{ marginTop: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="mf-stat-label">Total to send</span>
              <span style={{ fontSize: 20, fontWeight: 800 }}>{totalAmount} {tokenSymbol}</span>
            </div>
          </div>

          <div style={{ height: 1, background: "#EEF0F4" }} />

          <div style={{ padding: "26px 28px", background: "#F7F8FA" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
              <span style={{ width: 40, height: 40, borderRadius: 999, border: "1px solid #E4E7ED", background: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 800, flex: "none" }}><IcoSend /></span>
              <span style={{ fontSize: 19, fontWeight: 800, letterSpacing: "-0.01em" }}>Review and send</span><span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: "#8A97AB" }}>One signature per chunk</span>
            </div>
            <button onClick={buildChunks} style={btnGhost}>{"\u25A6"} Build Chunks ({previewChunks.length} chunks)</button>
            {chunks.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 14 }}>
                {chunks.map((chunk) => (
                  <div key={chunk.index} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, border: "1px solid #E4E7ED", borderRadius: 14, background: "#FFFFFF", padding: "15px 18px" }}>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ fontSize: 14.5, fontWeight: 800, margin: 0 }}>Chunk {chunk.index + 1} - {chunk.entries.length} addresses</p>
                      <p style={{ ...hint, wordBreak: "break-all" }}>
                        {chunk.gasEstimate ? `Gas: ${chunk.gasEstimate}` : "Gas: estimating..."}
                        {chunk.hash ? ` | ${chunk.hash.slice(0, 10)}...${chunk.hash.slice(-8)}` : ""}
                      </p>
                    </div>
                    <span className={chunk.status === "done" ? "mf-badge mf-badge-green" : chunk.status === "failed" ? "mf-badge" : "mf-badge mf-badge-blue"} style={chunk.status === "failed" ? { background: "#FDECEC", color: "#D64545" } : undefined}>
                      {chunk.status.toUpperCase()}
                    </span>
                  </div>
                ))}
                <button onClick={exportResults} style={{ ...btnGhost, padding: "10px 16px", fontSize: 12.5 }}>{"\u2193"} Export Results CSV</button>
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
              <button onClick={approveToken} disabled={isApproving || chunks.length === 0 || !needsApprove} style={{ ...btnGhost, opacity: isApproving || chunks.length === 0 || !needsApprove ? 0.5 : 1 }}>
                {isApproving ? "Approving..." : needsApprove ? `Approve ${totalAmount} ${tokenSymbol}` : "Already Approved"}
              </button>
              <button onClick={executeAll} disabled={isRunning || chunks.length === 0 || insufficient} style={{ ...btnPrimary, opacity: isRunning || chunks.length === 0 || insufficient ? 0.5 : 1, padding: "16px 22px", fontSize: 16 }}>
                {isRunning ? `Sending chunk ${currentChunk + 1} of ${chunks.length}...` : `Execute All (${chunks.length} chunks)`}
              </button>
            </div>
            {error && (
              <p style={{ border: "1px solid #F5C6C6", borderRadius: 14, background: "#FDECEC", padding: "14px 16px", fontSize: 13.5, fontWeight: 700, color: "#B42318", marginTop: 14, lineHeight: 1.5 }}>{error}</p>
            )}
            <p style={{ ...hint, wordBreak: "break-all", marginTop: 16 }}>Contract: {BATCH_SENDER}</p>
          </div>
        </div>
      </div>
    </main>
  );
}
