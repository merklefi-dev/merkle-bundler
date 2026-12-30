"use client";

import { useEffect, useMemo, useState } from "react";
import { CONTRACTS } from "../../lib/contracts";
import { makeProvider } from "../../lib/rpc";
import { CHAIN_ID, EXPLORER, BLOCKSCOUT } from "../../lib/chain";
import { ethers } from "ethers";
import { FONT, PAGE, CONTAINER, HERO_TITLE, HERO_DESC, CARD, INPUT, LABEL, HINT, BTN_PRIMARY_BLOCK, BTN_OUTLINE_BLOCK } from "../../lib/ui";

const BATCH_SENDER = CONTRACTS.batchSender;
const FEE_PER_COIN = ethers.parseEther("0.000005");
const MAX_COINS = 100;

const SWEEP_ABI = [
  "function sweep(address to, address[] tokens, uint256[] amounts) external payable",
];
const ERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
  "function balanceOf(address owner) external view returns (uint256)",
];

type Coin = { address: string; symbol: string; decimals: number; balanceWei: bigint; balance: string };

const card = CARD;
const label: React.CSSProperties = { ...LABEL, marginTop: 0, marginBottom: 8 };
const input = INPUT;
const hint = HINT;
const btnPrimary = BTN_PRIMARY_BLOCK;
const btnGhost = BTN_OUTLINE_BLOCK;

function fmtAmount(raw: string): string {
  const clean = raw.replace(/,/g, "");
  const [whole, ...rest] = clean.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return rest.length ? grouped + "." + rest.join("") : grouped;
}
function fmtBalance(balance: string): string {
  const n = Number(balance);
  if (!isFinite(n)) return balance;
  if (n !== 0 && (n >= 1e12 || n < 0.0001)) return n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 });
  return n.toLocaleString("en-US", { maximumFractionDigits: 6 });
}
export default function SweeperPage() {
  const [wallet, setWallet] = useState("");
  const [chainId, setChainId] = useState(CHAIN_ID);
  const [coins, setCoins] = useState<Coin[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [destination, setDestination] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [txHash, setTxHash] = useState("");

  useEffect(() => {
    if (localStorage.getItem("merklefi_disconnected") === "1") return;
    const eth = (window as any).__merkleProvider || ((localStorage.getItem("merklefi_wallet_uuid") || localStorage.getItem("merklefi_wallet_rdns")) ? null : (window as any).ethereum);
    const onWallet = (e: Event) => { const d = (e as CustomEvent).detail; if (d) setWallet(d); };
    window.addEventListener("merklefi:wallet", onWallet);
    if (eth) eth.request({ method: "eth_accounts" }).then((a: string[]) => { if (a[0]) { setWallet(a[0]); window.dispatchEvent(new CustomEvent("merklefi:wallet", { detail: a[0] })); } }).catch(() => {});
    return () => window.removeEventListener("merklefi:wallet", onWallet);
  }, []);

  useEffect(() => {
    setChainId(Number(localStorage.getItem("merklefi-chain") || CHAIN_ID));
    const onChain = (e: Event) => setChainId(Number((e as CustomEvent).detail));
    window.addEventListener("merklefi:chain", onChain);
    return () => window.removeEventListener("merklefi:chain", onChain);
  }, []);

  async function scanCoins(owner: string) {
    setLoading(true);
    try {
      const res = await fetch(BLOCKSCOUT + "/api/v2/addresses/" + owner + "/token-balances");
      const rows = await res.json();
      const list: Coin[] = (Array.isArray(rows) ? rows : [])
        .filter((row: any) => row.token && ethers.isAddress((row.token.address || row.token.address_hash) || "") && BigInt(row.value || "0") > BigInt(0))
        .map((row: any) => {
          const decimals = Number(row.token.decimals || 18);
          const balanceWei = BigInt(row.value);
          return { address: ethers.getAddress(row.token.address || row.token.address_hash), symbol: row.token.symbol || "?", decimals, balanceWei, balance: ethers.formatUnits(balanceWei, decimals) };
        })
        .sort((a: Coin, b: Coin) => Number(b.balance) - Number(a.balance));
      setCoins(list);
      setSelected({});
      setAmounts({});
    } catch {
      setCoins([]);
      setError("Failed to scan wallet coins. Try refresh.");
    } finally { setLoading(false); }
  }

  useEffect(() => {
    if (chainId !== CHAIN_ID) { setCoins([]); return; }
    if (!wallet) { setCoins([]); return; }
    scanCoins(wallet);
  }, [wallet, chainId]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return coins;
    return coins.filter((c) => c.symbol.toLowerCase().includes(q) || c.address.toLowerCase().includes(q));
  }, [coins, search]);

  const chosen = useMemo(() => coins.filter((c) => selected[c.address.toLowerCase()]), [coins, selected]);
  const feeWei = FEE_PER_COIN * BigInt(chosen.length);

  function toggle(coin: Coin) {
    const key = coin.address.toLowerCase();
    setSelected((prev) => ({ ...prev, [key]: !prev[key] }));
    setAmounts((prev) => (prev[key] ? prev : { ...prev, [key]: coin.balance }));
  }

  function selectVisible() {
    setSelected((prev) => {
      const next = { ...prev };
      let count = Object.values(next).filter(Boolean).length;
      for (const c of visible) {
        const key = c.address.toLowerCase();
        if (!next[key] && count < MAX_COINS) { next[key] = true; count++; }
      }
      return next;
    });
    setAmounts((prev) => {
      const next = { ...prev };
      for (const c of visible) { const key = c.address.toLowerCase(); if (!next[key]) next[key] = fmtAmount(c.balance); }
      return next;
    });
  }

  async function connectWallet() {
    setError("");
    const eth = ((window as any).__merkleProvider || (window as any).ethereum);
    if (!eth) { setError("No wallet found. Install MetaMask first."); return; }
    await eth.request({ method: "eth_requestAccounts" });
    const provider = new ethers.BrowserProvider(eth as ethers.Eip1193Provider);
    const signer = await provider.getSigner();
    const addr = await signer.getAddress();
    localStorage.removeItem("merklefi_disconnected");
    setWallet(addr);
    window.dispatchEvent(new CustomEvent("merklefi:wallet", { detail: addr }));
  }

  async function ensureChain(eth: any): Promise<boolean> {
    const id = await eth.request({ method: "eth_chainId" });
    if (parseInt(id, 16) === CHAIN_ID) return true;
    try {
      await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x" + CHAIN_ID.toString(16) }] });
      return true;
    } catch {
      setError("Wrong network. Switch wallet to the selected chain first.");
      return false;
    }
  }

  async function executeSweep() {
    setError("");
    setTxHash("");
    if (!wallet) { setError("Connect wallet first."); return; }
    if (!ethers.isAddress(destination)) { setError("Enter a valid destination address."); return; }
    if (destination.toLowerCase() === wallet.toLowerCase()) { setError("Destination is the same as the source wallet."); return; }
    if (chosen.length === 0) { setError("Select at least 1 coin to sweep."); return; }
    if (chosen.length > MAX_COINS) { setError("Max " + MAX_COINS + " coins per sweep. Split into multiple sweeps."); return; }
    let parsed: { coin: Coin; wei: bigint }[] = [];
    try {
      parsed = chosen.map((coin) => {
        const raw = (amounts[coin.address.toLowerCase()] || "").replace(/,/g, "").trim();
        const wei = ethers.parseUnits(raw, coin.decimals);
        if (wei <= BigInt(0)) throw new Error("Amount for " + coin.symbol + " must be above 0.");
        if (wei > coin.balanceWei) throw new Error("Amount for " + coin.symbol + " is above its balance.");
        return { coin, wei };
      });
    } catch (e: any) { setError(e?.message || "Check the amounts."); return; }
    const eth = ((window as any).__merkleProvider || (window as any).ethereum);
    if (!eth) { setError("No wallet found. Install MetaMask first."); return; }
    if (!(await ensureChain(eth))) return;
    setRunning(true);
    try {
      const provider = new ethers.BrowserProvider(eth as ethers.Eip1193Provider);
      const signer = await provider.getSigner();
      const rpc = makeProvider();
      for (let i = 0; i < parsed.length; i++) {
        const { coin, wei } = parsed[i];
        const read = new ethers.Contract(coin.address, ERC20_ABI, rpc);
        const allowance: bigint = await read.allowance(wallet, BATCH_SENDER);
        if (allowance < wei) {
          setStatus("Approving " + coin.symbol + " (" + (i + 1) + " of " + parsed.length + ")...");
          const token = new ethers.Contract(coin.address, ERC20_ABI, signer);
          const tx = await token.approve(BATCH_SENDER, wei);
          await tx.wait();
        }
      }
      setStatus("Sweeping " + parsed.length + " coins in one transaction...");
      const contract = new ethers.Contract(BATCH_SENDER, SWEEP_ABI, signer);
      const tx = await contract.sweep(ethers.getAddress(destination), parsed.map((p) => p.coin.address), parsed.map((p) => p.wei), { value: feeWei });
      await tx.wait();
      setTxHash(tx.hash);
      setStatus("Swept " + parsed.length + " coins to " + destination + ".");
      scanCoins(wallet);
    } catch (e: any) {
      setError(e?.shortMessage || e?.reason || e?.message || "Sweep failed.");
      setStatus("");
    } finally { setRunning(false); }
  }

  return (
    <main style={PAGE}>
      <div style={CONTAINER}>
        <h1 style={HERO_TITLE}>Merkle <span style={{ color: "var(--accent)" }}>Sweeper</span></h1>
        <p style={HERO_DESC}>
          Move many ERC20 coins from this wallet to one destination in a single transaction. Max {MAX_COINS} coins per sweep, protocol fee 0.000005 ETH per coin. Runs on Arbitrum Sepolia.
        </p>

        {chainId !== CHAIN_ID && (
          <p style={{ marginTop: 20, border: "1px solid rgba(245,158,11,0.35)", borderRadius: 14, background: "rgba(245,158,11,0.12)", padding: "15px 18px", fontSize: 14, fontWeight: 700, color: "#F5C66B", lineHeight: 1.55 }}>
            Merkle Sweeper is only deployed on Arbitrum Sepolia. Switch network in the header to use it.
          </p>
        )}
        {!wallet && (
          <div style={{ maxWidth: 860, margin: "20px auto 0" }}><button onClick={connectWallet} style={{ ...btnPrimary, width: "auto", padding: "13px 30px" }}>Connect Wallet</button></div>
        )}

        <div className="mf-card" style={{ maxWidth: 860, margin: "20px auto 0", padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "26px 28px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
              <span style={{ fontSize: 19, fontWeight: 800, letterSpacing: "-0.01em" }}>Sweep coins</span>
              <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: "var(--muted)" }}>{wallet ? wallet.slice(0, 6) + "..." + wallet.slice(-4) : "Not connected"}</span>
            </div>

            <label style={label}>Destination address</label>
            <input value={destination} onChange={(e) => setDestination(e.target.value.trim())} placeholder="0x..." spellCheck={false} autoComplete="off" style={{ ...input, fontFamily: "monospace", fontSize: 13.5 }} />
            <p style={{ ...hint, fontSize: 12.5, marginTop: 8 }}>Every selected coin lands in this one wallet. Double-check the address, sweeps cannot be reversed.</p>

            <div style={{ display: "flex", gap: 10, marginTop: 22, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: 15, fontWeight: 800 }}>Your coins</span>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--muted)" }}>{loading ? "Scanning..." : coins.length + " found, " + chosen.length + " selected"}</span>
              <span style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
                <button style={{ ...btnGhost, padding: "8px 14px", fontSize: 12.5 }} onClick={selectVisible}>Select shown</button>
                <button style={{ ...btnGhost, padding: "8px 14px", fontSize: 12.5 }} onClick={() => setSelected({})}>Clear</button>
                <button style={{ ...btnGhost, padding: "8px 14px", fontSize: 12.5 }} onClick={() => wallet && scanCoins(wallet)}>Refresh</button>
              </span>
            </div>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search symbol or address" spellCheck={false} autoComplete="off" style={{ ...input, marginTop: 12 }} />

            <div style={{ marginTop: 12, border: "1px solid var(--border)", borderRadius: 14, overflow: "hidden", maxHeight: 420, overflowY: "auto" }}>
              {visible.length === 0 && (
                <div style={{ padding: "22px 16px", fontSize: 13.5, color: "var(--muted)", background: "var(--surface)" }}>{loading ? "Scanning wallet coins..." : wallet ? "No ERC20 balance found in this wallet." : "Connect wallet first."}</div>
              )}
              {visible.map((coin) => {
                const key = coin.address.toLowerCase();
                const on = !!selected[key];
                return (
                  <div key={coin.address} style={{ display: "flex", alignItems: "center", gap: 12, borderBottom: "1px solid var(--border)", padding: "12px 16px", background: on ? "rgba(var(--accent-rgb),0.10)" : "var(--surface)" }}>
                    <input type="checkbox" checked={on} onChange={() => toggle(coin)} style={{ width: 17, height: 17, accentColor: "var(--accent)", cursor: "pointer", flex: "none" }} />
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span style={{ display: "block", fontSize: 14.5, fontWeight: 800, color: "var(--text)" }}>{coin.symbol}</span>
                      <span style={{ display: "block", fontSize: 12, color: "var(--muted)", fontFamily: FONT }}>{coin.address.slice(0, 6)}...{coin.address.slice(-4)} - balance {fmtBalance(coin.balance)}</span>
                    </span>
                    {on && (
                      <span style={{ display: "flex", gap: 6, alignItems: "center", flex: "none" }}>
                        <input value={amounts[key] || ""} onChange={(e) => setAmounts((prev) => ({ ...prev, [key]: fmtAmount(e.target.value.replace(/[^0-9.]/g, "")) }))} inputMode="decimal" style={{ ...input, width: 220, padding: "9px 12px", fontSize: 12.5, borderRadius: 12, background: "var(--surface)", border: "1px solid var(--border)", textAlign: "right" }} />
                        <button style={{ ...btnGhost, padding: "8px 12px", fontSize: 12 }} onClick={() => setAmounts((prev) => ({ ...prev, [key]: coin.balance }))}>MAX</button>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div style={{ marginTop: 18, border: "1px solid var(--border)", borderRadius: 14, background: "var(--bg)", padding: "15px 18px", fontSize: 13.5, lineHeight: 1.7, color: "var(--text)" }}>
              <div>Selected: <b style={{ color: "var(--text)" }}>{chosen.length} coins</b>{chosen.length > MAX_COINS ? <span style={{ color: "#FF8A8A" }}> - over the {MAX_COINS} coin limit, deselect {chosen.length - MAX_COINS}</span> : null}</div>
              <div>Protocol fee: <b style={{ color: "var(--text)" }}>{ethers.formatEther(feeWei)} ETH</b> <span style={{ color: "var(--muted)" }}>(0.000005 ETH per coin)</span></div>
              <div style={{ color: "var(--muted)", fontSize: 12.5 }}>Coins without allowance need one approve each first. The sweep itself is a single transaction.</div>
            </div>

            <button onClick={executeSweep} disabled={running || chosen.length === 0} style={{ ...btnPrimary, marginTop: 16, opacity: running || chosen.length === 0 ? 0.55 : 1, cursor: running || chosen.length === 0 ? "not-allowed" : "pointer" }}>
              {running ? "Working..." : "Sweep " + chosen.length + " coins"}
            </button>

            {status && <p style={{ margin: "14px 0 0", padding: "11px 14px", background: "rgba(var(--accent-rgb),0.12)", border: "1px solid rgba(var(--accent-rgb),0.35)", borderRadius: 12, fontSize: 13, fontWeight: 700, color: "var(--accent)", lineHeight: 1.55 }}>{status}</p>}
            {txHash && <p style={{ margin: "10px 0 0", fontSize: 13, fontWeight: 700 }}>Sweep tx: <a href={EXPLORER + "/tx/" + txHash} target="_blank" rel="noreferrer" style={{ color: "var(--accent)", textDecoration: "none" }}>{txHash.slice(0, 10)}...{txHash.slice(-8)}</a></p>}
            {error && <p style={{ margin: "14px 0 0", padding: "11px 14px", background: "rgba(255,92,92,0.10)", border: "1px solid rgba(255,92,92,0.35)", borderRadius: 12, fontSize: 13, fontWeight: 700, color: "#FF8A8A", lineHeight: 1.55 }}>{error}</p>}
          </div>
        </div>
      </div>
    </main>
  );
}
