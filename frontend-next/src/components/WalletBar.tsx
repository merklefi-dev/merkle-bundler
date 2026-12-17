"use client";
import { useEffect, useState } from "react";
import { ethers } from "ethers";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const SMART_ACCOUNT_FACTORY = "0xee11FA48793afBfCCcd2F3a2455DC0846E7fF5c7";

export function WalletBar() {
  const [addr, setAddr] = useState("");
  const [smartAddr, setSmartAddr] = useState("");
  const [mode, setMode] = useState<"EOA" | "SMART">("EOA");
  const [open, setOpen] = useState(false); const [wallets, setWallets] = useState<{ uuid: string; name: string; icon: string; provider: any }[]>([]);
  useEffect(() => {
    const eth = (window as any).ethereum;
    if (eth) {
      eth.request({ method: "eth_accounts" }).then((a: string[]) => { if (a[0]) setAddr((prev) => prev || a[0]); }).catch(() => {});
      eth.on?.("accountsChanged", (a: string[]) => setAddr(a[0] || ""));
    }
    const onWallet = (e: Event) => setAddr((e as CustomEvent).detail || "");
    const onAnnounce = (e: Event) => {
      const d = (e as CustomEvent).detail;
      setWallets((w) => w.some((x) => x.uuid === d.info.uuid) ? w : [...w, { uuid: d.info.uuid, name: d.info.name, icon: d.info.icon, provider: d.provider }]);
    };
    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    window.addEventListener("merklefi:wallet", onWallet);
    return () => window.removeEventListener("merklefi:wallet", onWallet);
  }, []);
  useEffect(() => {
    setSmartAddr("");
    if (!addr) return;
    let cancelled = false;
    (async () => {
      try {
        const factory = new ethers.Contract(SMART_ACCOUNT_FACTORY, ["function getAddress(address owner, uint256 salt) view returns (address)"], new ethers.JsonRpcProvider(RPC));
        const ownCode = await new ethers.JsonRpcProvider(RPC).getCode(addr); const derived: string = ownCode.startsWith("0xef0100") ? addr : await factory["getAddress(address,uint256)"](addr, 2); if (!cancelled) setSmartAddr(derived);
      } catch { }
    })();
    return () => { cancelled = true; };
  }, [addr]);
  function pickWallet(w: { provider: any }) {
    (window as any).__merkleProvider = w.provider;
    setOpen(false);
    window.dispatchEvent(new Event("merklefi:connect"));
  }
  function pick(m: "EOA" | "SMART") {
    setMode(m);
    setOpen(false);
    window.dispatchEvent(new CustomEvent("merklefi:account-mode", { detail: m }));
    if (!addr) window.dispatchEvent(new Event("merklefi:connect"));
  }
  const shown = mode === "SMART" && smartAddr ? smartAddr : addr;
  return (
    <span style={{ position: "relative", display: "inline-flex", gap: 8, alignItems: "center" }}>
      {addr ? (
        <button onClick={() => setOpen(!open)} style={{ padding: "9px 14px", borderRadius: 999, border: "none", background: "#EAF0FE", color: "#2561E5", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}>
          {mode === "SMART" ? "Smart " : ""}{shown.slice(0, 6)}...{shown.slice(-4)} ▾
        </button>
      ) : (
        <button onClick={() => setOpen(!open)} style={{ padding: "9px 18px", borderRadius: 999, border: "none", background: "#2561E5", color: "#fff", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}>
          Connect Wallet ▾
        </button>
      )}
      {open && (
        <span style={{ position: "absolute", top: "calc(100% + 8px)", right: 0, background: "#fff", border: "1px solid #E2E4E8", borderRadius: 16, padding: 8, display: "flex", flexDirection: "column", gap: 4, minWidth: 230, boxShadow: "0 12px 32px rgba(15,35,64,0.12)", zIndex: 60 }}>
          {!addr && wallets.length > 0 && <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "#687487", padding: "6px 12px 2px" }}>WALLET</span>}
          {!addr && wallets.map((w) => (
            <button key={w.uuid} onClick={() => pickWallet(w)} style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", padding: "10px 12px", borderRadius: 10, border: "none", background: "transparent", cursor: "pointer", fontFamily: "inherit" }}>
              <img src={w.icon} alt="" width={22} height={22} style={{ borderRadius: 6 }} />
              <span style={{ fontSize: 14, fontWeight: 800, color: "#0F2340" }}>{w.name}</span>
            </button>
          ))}
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "#687487", padding: "6px 12px 2px" }}>ACCOUNT TYPE</span>
          <button onClick={() => pick("EOA")} style={{ textAlign: "left", padding: "10px 12px", borderRadius: 10, border: "none", background: mode === "EOA" ? "#EAF0FE" : "transparent", cursor: "pointer", fontFamily: "inherit" }}>
            <span style={{ display: "block", fontSize: 14, fontWeight: 800, color: "#0F2340" }}>EOA Wallet</span>
            <span style={{ display: "block", fontSize: 12, color: "#687487" }}>{addr ? addr.slice(0, 6) + "..." + addr.slice(-4) + " - gas in ETH" : "Gas paid in ETH"}</span>
          </button>
          <button onClick={() => pick("SMART")} style={{ textAlign: "left", padding: "10px 12px", borderRadius: 10, border: "none", background: mode === "SMART" ? "#EAF0FE" : "transparent", cursor: "pointer", fontFamily: "inherit" }}>
            <span style={{ display: "block", fontSize: 14, fontWeight: 800, color: "#0F2340" }}>Smart Account</span>
            <span style={{ display: "block", fontSize: 12, color: "#687487" }}>{smartAddr ? smartAddr.slice(0, 6) + "..." + smartAddr.slice(-4) + " - gas in USDC" : "Gas paid in USDC via paymaster"}</span>
          </button>
        </span>
      )}
      {addr && (
        <button onClick={() => window.dispatchEvent(new Event("merklefi:toggle-portfolio"))} style={{ padding: "9px 16px", borderRadius: 999, border: "1px solid #E2E4E8", background: "#fff", color: "#0F2340", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}>
          Portfolio
        </button>
      )}
    </span>
  );
}
