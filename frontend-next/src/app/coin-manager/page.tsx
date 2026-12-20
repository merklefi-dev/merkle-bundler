"use client";

import { useState } from "react";
import { ethers } from "ethers";
import { makeProvider } from "../../lib/rpc";

const FACTORY = "0xC2F679445aa4d950959455B36a490872A4Dbd0d7";
const DEAD = "0x000000000000000000000000000000000000dEaD";
const FONT = "Inter, system-ui, sans-serif";
const FACTORY_ABI = ["function getAllTokens() view returns (address[])"];
const TOKEN_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function owner() view returns (address)",
  "function mintable() view returns (bool)",
  "function logoURI() view returns (string)",
  "function mint(address to, uint256 amount)",
  "function setLogo(string newLogoURI)",
  "function transferOwnership(address newOwner)",
];
const INPUT: React.CSSProperties = { width: "100%", padding: "12px 16px", borderRadius: 14, border: "1px solid #E2E4E8", fontSize: 14, fontFamily: FONT, boxSizing: "border-box", marginTop: 8 };
const BTN: React.CSSProperties = { padding: "10px 18px", borderRadius: 999, border: "none", background: "#2561E5", color: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 800, fontFamily: FONT };
const BTN2: React.CSSProperties = { ...BTN, background: "#fff", color: "#0F2340", border: "1px solid #E2E4E8" };

type Coin = { address: string; name: string; symbol: string; decimals: number; supply: string; balance: string; mintable: boolean; logoURI: string; owned: boolean };

export default function CoinManagerPage() {
  const [wallet, setWallet] = useState("");
  const [coins, setCoins] = useState<Coin[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [mintAmt, setMintAmt] = useState<Record<string, string>>({});

  async function signer() {
    const provider = new ethers.BrowserProvider((window as any).ethereum);
    return provider.getSigner();
  }

  async function connect() {
    if (!(window as any).ethereum) { setStatus("No wallet found. Install MetaMask first."); return; }
    setLoading(true);
    try {
      const s = await signer();
      const addr = await s.getAddress();
      setWallet(addr);
      await load(addr);
    } catch (e: any) { setStatus(e?.shortMessage || e?.message || "Connect failed"); }
    setLoading(false);
  }

  async function load(addr: string) {
    setStatus("Scanning your tokens...");
    const rpc = makeProvider();
    const factory = new ethers.Contract(FACTORY, FACTORY_ABI, rpc);
    const all: string[] = [...(await factory.getAllTokens())];
    const iface = new ethers.Interface(TOKEN_ABI);
    const fields = ["name", "symbol", "decimals", "totalSupply", "balanceOf", "owner"];
    const calls = all.flatMap((t) => fields.map((f) => ({ target: t, callData: iface.encodeFunctionData(f, f === "balanceOf" ? [addr] : []) })));
    const mc = new ethers.Contract("0xcA11bde05977b3631167028862bE2a173976CA11", ["function aggregate(tuple(address target, bytes callData)[] calls) view returns (uint256 blockNumber, bytes[] returnData)"], rpc);
    const [, res] = await mc.aggregate(calls);
    const coins: Coin[] = [];
    all.forEach((t, i) => {
      const v = fields.map((f, j) => {
        try { return iface.decodeFunctionResult(f, res[i * fields.length + j])[0]; } catch { return null; }
      });
      const [name, symbol, decimals, supply, balance, owner] = v;
      if (!symbol || decimals === null) return;
      const owned = !!owner && String(owner).toLowerCase() === addr.toLowerCase();
      const bal = balance ?? 0n;
      if (!owned && bal === 0n) return;
      coins.push({ address: t, name: name || symbol, symbol, decimals: Number(decimals), supply: ethers.formatUnits(supply ?? 0n, decimals), balance: ethers.formatUnits(bal, decimals), mintable: false, logoURI: "", owned });
    });
    await Promise.all(coins.map(async (c) => {
      const t = new ethers.Contract(c.address, TOKEN_ABI, rpc);
      c.mintable = await t.mintable().catch(() => false);
      c.logoURI = await t.logoURI().catch(() => "");
    }));
    setCoins(coins.reverse());
    setStatus(coins.length ? "" : "No tokens found for this wallet yet. Create one in the Bundler first.");
  }

  async function act(label: string, fn: (c: ethers.Contract) => Promise<any>, coin: Coin) {
    setLoading(true);
    setStatus(label + " " + coin.symbol + "...");
    try {
      const c = new ethers.Contract(coin.address, TOKEN_ABI, await signer());
      const tx = await fn(c);
      await tx.wait();
      setStatus(label + " done for " + coin.symbol + ".");
      await load(wallet);
    } catch (e: any) { setStatus(e?.shortMessage || e?.reason || e?.message || label + " failed"); }
    setLoading(false);
  }

  async function uploadLogo(coin: Coin, file: File) {
    setStatus("Uploading logo...");
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/upload-logo", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) { setStatus(data.error || "Logo upload failed"); return; }
    await act("Set logo", (c) => c.setLogo(data.url), coin);
  }

  return (
    <div style={{ minHeight: "100vh", background: "#F8F9FB", fontFamily: FONT, color: "#0F2340" }}>
      <div style={{ maxWidth: 860, margin: "0 auto", padding: "48px 24px" }}>
        <div style={{ fontWeight: 800, letterSpacing: "0.18em", fontSize: 13 }}>MERKLE<span style={{ color: "#2561E5" }}>FI</span></div>
        <h1 style={{ fontSize: 36, fontWeight: 800, margin: "16px 0 8px" }}>Coin Manager</h1>
        <p style={{ color: "#687487", fontSize: 15, lineHeight: 1.6, margin: 0 }}>Tokens you own, straight from the factory. Mint more, change the logo, or renounce ownership.</p>

        {!wallet ? (
          <button onClick={connect} disabled={loading} style={{ ...BTN, marginTop: 28, padding: "16px 32px", fontSize: 15 }}>{loading ? "Connecting..." : "Connect Wallet"}</button>
        ) : (
          <div style={{ marginTop: 24, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, fontWeight: 700, padding: "10px 16px", borderRadius: 999, background: "#EAF0FE", color: "#2561E5" }}>{wallet.slice(0, 6)}...{wallet.slice(-4)}</span>
            <button onClick={() => load(wallet)} disabled={loading} style={BTN2}>Refresh</button>
          </div>
        )}

        {status && <div style={{ marginTop: 20, fontSize: 14, padding: "14px 18px", borderRadius: 16, background: "#fff", border: "1px solid #E2E4E8", lineHeight: 1.6 }}>{status}</div>}

        {coins.map((coin) => (
          <div key={coin.address} style={{ marginTop: 20, padding: 24, borderRadius: 24, background: "#fff", border: "1px solid #E2E4E8" }}>
            <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
              {coin.logoURI ? <img src={coin.logoURI} alt="" width={56} height={56} style={{ borderRadius: 999, objectFit: "cover", border: "1px solid #E2E4E8" }} onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} /> : <span style={{ width: 56, height: 56, borderRadius: 999, background: "#EAF0FE", color: "#2561E5", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 22 }}>{coin.symbol.slice(0, 1)}</span>}
              <div>
                <div style={{ fontWeight: 800, fontSize: 19 }}>{coin.name} <span style={{ color: "#2561E5" }}>{coin.symbol}</span></div>
                <div style={{ fontSize: 12, color: "#687487", wordBreak: "break-all" }}>{coin.address} <button onClick={() => navigator.clipboard.writeText(coin.address)} style={{ marginLeft: 4, padding: "1px 9px", borderRadius: 999, border: "1px solid #E2E4E8", background: "#fff", cursor: "pointer", fontSize: 11, fontWeight: 800, fontFamily: FONT }}>Copy</button></div>
              </div>
              <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 800, letterSpacing: "0.06em", padding: "6px 12px", borderRadius: 999, background: coin.mintable ? "#FEF3C7" : "#EAF0FE", color: coin.mintable ? "#B45309" : "#2561E5" }}>{coin.mintable ? "MINTABLE" : "FIXED SUPPLY"}</span>
            </div>

            <div style={{ display: "flex", gap: 28, marginTop: 18, flexWrap: "wrap", fontSize: 14 }}>
              <div><div style={{ color: "#687487", fontSize: 12, fontWeight: 700 }}>Total Supply</div><div style={{ fontWeight: 800 }}>{Number(coin.supply).toLocaleString("en-US")} {coin.symbol}</div></div>
              <div><div style={{ color: "#687487", fontSize: 12, fontWeight: 700 }}>Your Balance</div><div style={{ fontWeight: 800 }}>{Number(coin.balance).toLocaleString("en-US")} {coin.symbol}</div></div>
              <div><div style={{ color: "#687487", fontSize: 12, fontWeight: 700 }}>Decimals</div><div style={{ fontWeight: 800 }}>{coin.decimals}</div></div>
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap", alignItems: "flex-end" }}>
              {coin.mintable && (
                <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                  <input value={mintAmt[coin.address] || ""} inputMode="numeric" onChange={(e) => setMintAmt({ ...mintAmt, [coin.address]: e.target.value.replace(/[^0-9.]/g, "") })} placeholder="Mint amount" style={{ ...INPUT, width: 160, marginTop: 0 }} />
                  <button disabled={loading || !(Number(mintAmt[coin.address]) > 0)} onClick={() => act("Mint", (c) => c.mint(wallet, ethers.parseUnits(mintAmt[coin.address], coin.decimals)), coin)} style={BTN}>Mint</button>
                </div>
              )}
              <button disabled={loading} onClick={() => document.getElementById("logo-" + coin.address)?.click()} style={BTN2}>Change Logo</button>
              <input id={"logo-" + coin.address} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(coin, f); }} />
              <a href={"https://sepolia.arbiscan.io/token/" + coin.address} target="_blank" rel="noreferrer" style={{ ...BTN2, textDecoration: "none" }}>Explorer</a>
              <button disabled={loading} onClick={() => { if (confirm("Renounce ownership of " + coin.symbol + "? This cannot be undone. Mint and logo changes will be disabled forever.")) act("Renounce", (c) => c.transferOwnership(DEAD), coin); }} style={{ ...BTN2, color: "#B91C1C", borderColor: "#FECACA", marginLeft: "auto" }}>Renounce</button>
            </div>
          </div>
        ))}

        <footer style={{ marginTop: 48, paddingTop: 24, borderTop: "1px solid #E2E4E8", display: "flex", justifyContent: "space-between", fontSize: 13, color: "#687487" }}>
          <span style={{ fontWeight: 800, letterSpacing: "0.18em", color: "#0F2340" }}>MERKLE<span style={{ color: "#2561E5" }}>FI</span></span>
          <span>Coin Manager - Arbitrum Sepolia</span>
        </footer>
      </div>
    </div>
  );
}





