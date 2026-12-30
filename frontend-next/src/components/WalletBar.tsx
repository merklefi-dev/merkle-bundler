"use client";
import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { ethers } from "ethers";
import { makeProvider } from "../lib/rpc";
import { getLocalWallet, getLocalWallets, setActiveLocalWallet, createLocalWallet, getActiveLocalWalletAddress, hasLocalVault, hasLegacyPlaintext, isLocalWalletUnlocked, setupLocalVault, unlockLocalWallet, type LocalWalletEntry } from "../lib/merkleWallet";


function checksum(a: string) { try { return ethers.getAddress(a); } catch { return a; } }

const iconBtn: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 36,
  height: 36,
  borderRadius: 999,
  border: "1px solid var(--border)",
  background: "var(--surface)",
  cursor: "pointer",
  flexShrink: 0,
};

const rowBtn: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  width: "100%",
  textAlign: "left",
  padding: "11px 12px",
  borderRadius: 12,
  border: "none",
  background: "transparent",
  cursor: "pointer",
  fontFamily: "inherit",
};

export function WalletBar() {
  const [eoaAddr, setEoaAddr] = useState("");
  const [localAddr, setLocalAddr] = useState("");
  const [localWallets, setLocalWallets] = useState<LocalWalletEntry[]>([]);
  const [delegated, setDelegated] = useState(false); const [localDelegated, setLocalDelegated] = useState(false); const [delegatedMap, setDelegatedMap] = useState<Record<string, boolean>>({});
  const [mode, setMode] = useState<"EOA" | "SMART" | "LOCAL">("EOA");
  const [open, setOpen] = useState(false);
  const [showSwitch, setShowSwitch] = useState(false);
  const [showAllWallets, setShowAllWallets] = useState(false);
  const [showBackup, setShowBackup] = useState(false);
  const [revealedKey, setRevealedKey] = useState("");
  const [keyCopied, setKeyCopied] = useState(false);
  const [copied, setCopied] = useState(false);
  const [walletIcon, setWalletIcon] = useState("");
  const [connectError, setConnectError] = useState("");
  const [confirmAction, setConfirmAction] = useState<"create" | "reveal" | "">(""); const [vaultAction, setVaultAction] = useState<"setup" | "unlock" | "">(""); const [vaultPassword, setVaultPassword] = useState(""); const [vaultPassword2, setVaultPassword2] = useState(""); const [vaultError, setVaultError] = useState(""); const [pendingAfterVault, setPendingAfterVault] = useState("");
  const [wallets, setWallets] = useState<{ uuid: string; name: string; icon: string; rdns?: string; provider: any }[]>([]);
  const addr = mode === "LOCAL" ? localAddr : eoaAddr;
  function reloadIfWalletChanged(key: string) { const prev = sessionStorage.getItem("merklefi_active_wallet") || ""; sessionStorage.setItem("merklefi_active_wallet", key); if (/^(EOA|LOCAL):0x/.test(prev) && prev !== key) { window.location.reload(); return true; } return false; }

  useEffect(() => {
    const disconnected = localStorage.getItem("merklefi_disconnected") === "1";
    if (localStorage.getItem("merklefi_account_mode") === "SMART") localStorage.removeItem("merklefi_account_mode");
    const eth = (window as any).ethereum;
    if (eth && !disconnected && !localStorage.getItem("merklefi_wallet_uuid") && !localStorage.getItem("merklefi_wallet_rdns")) {
      eth.request({ method: "eth_accounts" }).then((a: string[]) => { if (a[0]) setEoaAddr(checksum(a[0])); }).catch(() => {});
    }
    if (eth) {
      eth.on?.("accountsChanged", (a: string[]) => {
        if (localStorage.getItem("merklefi_disconnected") === "1") return;
        if (!a[0]) { sessionStorage.setItem("merklefi_active_wallet", ""); setEoaAddr(""); window.dispatchEvent(new Event("merklefi:disconnect")); return; }
        if (localStorage.getItem("merklefi_account_mode") !== "LOCAL") sessionStorage.setItem("merklefi_active_wallet", "EOA:" + a[0].toLowerCase());
        setEoaAddr(a[0] ? checksum(a[0]) : "");
        if (a[0] && localStorage.getItem("merklefi_account_mode") !== "LOCAL") {
          window.dispatchEvent(new Event("merklefi:connect"));
        }
      });
    }
    const onWallet = (e: Event) => {
      const detail = (e as CustomEvent).detail || "";
      if (detail && localStorage.getItem("merklefi_account_mode") !== "LOCAL") setEoaAddr(checksum(detail));
    };
    const onAnnounce = (e: Event) => {
      const d = (e as CustomEvent).detail;
      setWallets((w) => w.some((x) => x.uuid === d.info.uuid) ? w : [...w, { uuid: d.info.uuid, name: d.info.name, icon: d.info.icon, rdns: d.info.rdns, provider: d.provider }]);
      if (localStorage.getItem("merklefi_wallet_rdns") ? localStorage.getItem("merklefi_wallet_rdns") === d.info.rdns : localStorage.getItem("merklefi_wallet_uuid") === d.info.uuid) {
        (window as any).__merkleProvider = d.provider;
        setWalletIcon(d.info.icon);
        localStorage.setItem("merklefi_wallet_icon", d.info.icon);
        if (localStorage.getItem("merklefi_disconnected") !== "1" && localStorage.getItem("merklefi_account_mode") !== "LOCAL") {
          d.provider.request({ method: "eth_accounts" }).then((a: string[]) => {
            if (a[0]) { setEoaAddr(checksum(a[0])); window.dispatchEvent(new CustomEvent("merklefi:wallet", { detail: checksum(a[0]) })); }
          }).catch(() => {});
        }
        d.provider.on?.("accountsChanged", (a: string[]) => {
          if (localStorage.getItem("merklefi_disconnected") === "1") return;
          if (!a[0]) { sessionStorage.setItem("merklefi_active_wallet", ""); setEoaAddr(""); window.dispatchEvent(new Event("merklefi:disconnect")); return; }
          if (localStorage.getItem("merklefi_account_mode") !== "LOCAL") sessionStorage.setItem("merklefi_active_wallet", "EOA:" + a[0].toLowerCase());
          setEoaAddr(checksum(a[0]));
          window.dispatchEvent(new CustomEvent("merklefi:wallet", { detail: checksum(a[0]) }));
        });
      }
      const eth2 = (window as any).ethereum;
      if (eth2 && !localStorage.getItem("merklefi_wallet_icon") && (d.provider === eth2 || (d.provider.isMetaMask && eth2.isMetaMask))) { setWalletIcon(d.info.icon); localStorage.setItem("merklefi_wallet_icon", d.info.icon); }
    };
    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    window.addEventListener("merklefi:wallet", onWallet);
    setWalletIcon(localStorage.getItem("merklefi_wallet_icon") || "");
    const lw = getLocalWallet();
    if (lw) setLocalAddr(checksum(lw.address));
    setLocalWallets(getLocalWallets());
    if (!disconnected && localStorage.getItem("merklefi_account_mode") === "LOCAL" && getActiveLocalWalletAddress()) {
      setMode("LOCAL");
      setTimeout(() => window.dispatchEvent(new CustomEvent("merklefi:account-mode", { detail: "LOCAL" })), 300);
    }
    return () => window.removeEventListener("merklefi:wallet", onWallet);
  }, []);

  useEffect(() => {
    setDelegated(false);
    if (!addr) return;
    let cancelled = false;
    (async () => {
      try {
        const ownCode = await makeProvider().getCode(addr);
        if (!cancelled) setDelegated(ownCode.startsWith("0xef0100"));
      } catch { }
    })();
    return () => { cancelled = true; };
  }, [addr]);

  useEffect(() => {
    setLocalDelegated(false);
    if (!localAddr) return;
    let cancelled = false;
    (async () => {
      try {
        const code = await makeProvider().getCode(localAddr);
        if (!cancelled) setLocalDelegated(code.startsWith("0xef0100"));
      } catch { }
    })();
    return () => { cancelled = true; };
  }, [localAddr]);

  useEffect(() => {
    setLocalDelegated(false);
    if (!localAddr) return;
    let cancelled = false;
    (async () => {
      try {
        const code = await makeProvider().getCode(localAddr);
        if (!cancelled) setLocalDelegated(code.startsWith("0xef0100"));
      } catch { }
    })();
    return () => { cancelled = true; };
  }, [localAddr]);

  useEffect(() => {
    if (!localWallets.length) return;
    let cancelled = false;
    (async () => {
      const provider = makeProvider();
      const entries = await Promise.all(localWallets.map(async (w) => {
        try { return [w.address.toLowerCase(), (await provider.getCode(w.address)).startsWith("0xef0100")] as const; }
        catch { return [w.address.toLowerCase(), false] as const; }
      }));
      if (!cancelled) setDelegatedMap(Object.fromEntries(entries));
    })();
    return () => { cancelled = true; };
  }, [localWallets]);

  function toggleOpen() {

    if (open) { setShowSwitch(false); setShowBackup(false); setRevealedKey(""); }
    if (!open) {
      setLocalWallets(getLocalWallets());
      const lw = getLocalWallet();
      if (lw) setLocalAddr(checksum(lw.address));
    }
    setOpen(!open);
  }

  function pickLocalWallet(address: string) {
    if (!isLocalWalletUnlocked()) { setActiveLocalWallet(address); setLocalAddr(address); setPendingAfterVault("pick:" + address); setVaultError(""); setVaultAction(hasLegacyPlaintext() || !hasLocalVault() ? "setup" : "unlock"); return; }
    const w = setActiveLocalWallet(address);
    if (!w) return;
    setLocalAddr(w.address);
    setLocalWallets(getLocalWallets());
    const wasDisconnected = localStorage.getItem("merklefi_disconnected") === "1";
    localStorage.removeItem("merklefi_disconnected");
    localStorage.setItem("merklefi_account_mode", "LOCAL");
    const prev = sessionStorage.getItem("merklefi_active_wallet") || "";
    sessionStorage.setItem("merklefi_active_wallet", "LOCAL:" + w.address.toLowerCase());
    setMode("LOCAL"); window.dispatchEvent(new CustomEvent("merklefi:account-mode", { detail: "LOCAL" }));
    setOpen(false);
  }

  function ensureLocalWallet() {
    if (!getLocalWallets().length) { setConfirmAction("create"); return null; }
    if (!isLocalWalletUnlocked()) { setPendingAfterVault("pickLocalMode"); setVaultError(""); setVaultAction(hasLegacyPlaintext() || !hasLocalVault() ? "setup" : "unlock"); return null; }
    return getLocalWallet();
  }

  async function pickWallet(w: { provider: any; icon?: string; uuid?: string; name?: string; rdns?: string }) {
    let accts: string[] = [];
    try {
      accts = await Promise.race([
        w.provider.request({ method: "eth_requestAccounts" }),
        new Promise((_, rej) => setTimeout(() => rej(new Error("No response from " + (w as any).name + " (" + ((w as any).rdns || "no rdns") + "). Open the extension manually and check for a pending request.")), 4000)),
      ]);
    } catch (e: any) { setConnectError(e?.message || String(e)); return; }
    if (w.uuid) localStorage.setItem("merklefi_wallet_uuid", w.uuid); if ((w as any).rdns) localStorage.setItem("merklefi_wallet_rdns", (w as any).rdns);
    if (w.icon) { setWalletIcon(w.icon); localStorage.setItem("merklefi_wallet_icon", w.icon); }
    (window as any).__merkleProvider = w.provider;
    localStorage.removeItem("merklefi_disconnected");
    setMode("EOA");
    localStorage.setItem("merklefi_account_mode", "EOA");
    setOpen(false);
    setShowSwitch(false);
    if (accts && accts[0]) { setEoaAddr(checksum(accts[0])); sessionStorage.setItem("merklefi_active_wallet", "EOA:" + accts[0].toLowerCase()); }
    window.dispatchEvent(new Event("merklefi:connect"));
  }

  function pick(m: "EOA" | "SMART" | "LOCAL") {
    if (m === "EOA" && !eoaAddr) { setShowSwitch(true); return; }
    if (m === "LOCAL" && !ensureLocalWallet()) return;
    const wasDisconnected = localStorage.getItem("merklefi_disconnected") === "1";
    localStorage.removeItem("merklefi_disconnected");
    
    setMode(m);
    localStorage.setItem("merklefi_account_mode", m);
    setOpen(false);
    setShowSwitch(false);
    if (m === "LOCAL") {
      const lw = getLocalWallet()!;
      setLocalAddr(checksum(lw.address));
      window.dispatchEvent(new CustomEvent("merklefi:account-mode", { detail: m }));
      return;
    }
    window.dispatchEvent(new CustomEvent("merklefi:account-mode", { detail: m }));
    if (!eoaAddr || wasDisconnected) window.dispatchEvent(new Event("merklefi:connect"));
  }

  function disconnect() {
    localStorage.setItem("merklefi_disconnected", "1");
    localStorage.removeItem("merklefi_account_mode");
    setMode("EOA");
    setEoaAddr("");
    setOpen(false);
    setShowSwitch(false);
    sessionStorage.setItem("merklefi_active_wallet", "");
    window.dispatchEvent(new Event("merklefi:disconnect"));
  }

  async function copyAddress() {
    if (!addr) return;
    try {
      await navigator.clipboard.writeText(addr);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { }
  }

  function revealKey() {
    const lw = getLocalWallet();
    if (!lw) return;
    setConfirmAction("reveal");
  }

  async function copyKey() {
    if (!revealedKey) return;
    try {
      await navigator.clipboard.writeText(revealedKey);
      setKeyCopied(true);
      setTimeout(() => setKeyCopied(false), 1500);
    } catch { }
  }

  async function submitVault() {
    setVaultError("");
    try {
      if (vaultAction === "setup") {
        if (vaultPassword !== vaultPassword2) { setVaultError("Passwords do not match"); return; }
        await setupLocalVault(vaultPassword);
      } else {
        const ok = await unlockLocalWallet(vaultPassword);
        if (!ok) { setVaultError("Wrong password"); return; }
      }
      const pending = pendingAfterVault;
      setVaultAction(""); setVaultPassword(""); setVaultPassword2(""); setPendingAfterVault("");
      setLocalWallets(getLocalWallets());
      const lw = getLocalWallet();
      if (lw) setLocalAddr(checksum(lw.address));
      if (pending === "create") { const w = await createLocalWallet(); setLocalAddr(w.address); setLocalWallets(getLocalWallets()); pick("LOCAL"); }
      else if (pending === "reveal") { if (lw) setRevealedKey(lw.privateKey); }
      else if (pending === "pickLocalMode") { pick("LOCAL"); }
      else if (pending.startsWith("pick:")) { localStorage.removeItem("merklefi_disconnected"); localStorage.setItem("merklefi_account_mode", "LOCAL"); sessionStorage.setItem("merklefi_active_wallet", "LOCAL:" + pending.slice(5).toLowerCase()); setMode("LOCAL"); setLocalAddr(pending.slice(5)); setOpen(false); window.dispatchEvent(new CustomEvent("merklefi:account-mode", { detail: "LOCAL" })); }
    } catch (e: any) { setVaultError(e?.message || String(e)); }
  }
  const visibleWallets = showAllWallets ? wallets : wallets.slice(0, 6);
  const accountRows: { key: "EOA" | "SMART" | "LOCAL"; label: string; hint: string }[] = [
    { key: "EOA", label: "EOA Wallet", hint: "gas in ETH" },
    { key: "LOCAL", label: localDelegated ? "Smart Wallet" : "Merkle Local Wallet", hint: localAddr ? localAddr.slice(0, 6) + "..." + localAddr.slice(-4) + (localDelegated ? " - 7702" : " - not upgraded") : "gas in USDC" },
  ];

  return (
    <span style={{ position: "relative", display: "inline-flex", gap: 6, alignItems: "center" }}>
      {addr ? (
        <>
          <button onClick={toggleOpen} style={{ padding: "9px 14px", borderRadius: 999, border: "none", background: "rgba(var(--accent-rgb),0.12)", color: "var(--accent)", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}>
            {mode === "LOCAL" ? <img className="mf-local-icon" src="/merkle-favicon.ico" alt="" width={18} height={18} style={{ background: "var(--surface)", borderRadius: 999, padding: 2, border: "1px solid var(--border)", boxSizing: "content-box", marginRight: 6, objectFit: "contain", flexShrink: 0, verticalAlign: -4 }} /> : walletIcon ? <img src={walletIcon} alt="" width={18} height={18} style={{ borderRadius: 5, marginRight: 6, verticalAlign: -4 }} /> : null}{addr.slice(0, 6)}...{addr.slice(-4)} {"\u25BE"}
          </button>
          <button onClick={copyAddress} title={copied ? "Copied" : "Copy address"} style={{ ...iconBtn, background: copied ? "rgba(var(--accent-rgb),0.12)" : "var(--surface)", color: copied ? "var(--accent)" : "var(--muted)", fontSize: 15, fontWeight: 800 }}>
            {copied ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg> : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>}</button>
          <button onClick={disconnect} title="Disconnect" style={{ ...iconBtn, border: "1px solid rgba(255,92,92,0.35)", background: "rgba(255,92,92,0.08)", color: "#FF5C5C", fontSize: 15, fontWeight: 800 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FF5C5C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></svg></button>
          <button onClick={() => window.dispatchEvent(new Event("merklefi:toggle-portfolio"))} title="Portfolio" style={{ ...iconBtn, color: "var(--text)", fontSize: 15, fontWeight: 800 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" /><path d="M3 5v14a2 2 0 0 0 2 2h16v-5" /><path d="M18 12a2 2 0 0 0 0 4h4v-4Z" /></svg></button>
        </>
      ) : (
        <button onClick={toggleOpen} style={{ padding: "9px 18px", borderRadius: 999, border: "none", background: "var(--accent)", color: "#FFFFFF", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}>
          Connect Wallet {"\u25BE"}
        </button>
      )}
      {open && (
        <span style={{ position: "absolute", top: "calc(100% + 8px)", right: 0, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, display: "flex", flexDirection: "column", width: 320, maxWidth: "calc(100vw - 24px)", maxHeight: "min(80vh, 640px)", boxShadow: "0 16px 40px rgba(15,35,64,0.16)", zIndex: 60, overflow: "hidden" }}>
          <span style={{ display: "flex", flexDirection: "column", gap: 2, padding: 8, overflowY: "auto" }}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--muted)", padding: "4px 12px 6px" }}>ACCOUNT TYPE</span>
            {accountRows.map((r) => (
              <button key={r.key} onClick={() => pick(r.key)} style={{ ...rowBtn, background: mode === r.key && addr ? "rgba(var(--accent-rgb),0.12)" : "transparent" }}>
                {r.key === "LOCAL" ? <img className="mf-local-icon" src="/merkle-favicon.ico" alt="" width={22} height={22} style={{ background: "var(--surface)", borderRadius: 999, padding: 2, border: "1px solid var(--border)", boxSizing: "content-box", marginRight: 6, objectFit: "contain", flexShrink: 0, verticalAlign: -4 }} /> : walletIcon ? <img src={walletIcon} alt="" width={22} height={22} style={{ borderRadius: 6, flexShrink: 0 }} /> : <span style={{ width: 22, flexShrink: 0 }} />}
                <span style={{ fontSize: 14, fontWeight: 800, color: "var(--text)" }}>{r.label}</span>
                <span style={{ marginLeft: "auto", fontSize: 12, color: "var(--muted)" }}>{r.hint}</span>
                <span style={{ width: 16, textAlign: "center", color: "var(--accent)", fontSize: 14, fontWeight: 800 }}>{mode === r.key && addr ? "\u2713" : ""}</span>
              </button>
            ))}
            {localWallets.length > 1 && (
              <span style={{ display: "flex", flexDirection: "column", gap: 6, padding: "4px 12px 8px" }}>
                <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--muted)" }}>LOCAL WALLET</span>
                <select
                  value={localAddr}
                  onChange={(e) => pickLocalWallet(e.target.value)}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}
                >
                  {localWallets.map((w) => (
                    <option key={w.address} value={w.address}>
                      {w.address.slice(0, 8)}...{w.address.slice(-6)}{delegatedMap[w.address.toLowerCase()] ? " - Smart Wallet" : ""}
                    </option>
                  ))}
                </select>
              </span>
            )}
            {localAddr && !localDelegated && (
              <span style={{ display: "flex", flexDirection: "column", gap: 8, margin: "4px 12px 8px", padding: "11px 12px", borderRadius: 12, border: "1px solid rgba(245,197,66,0.15)", background: "#FFFBF2" }}>
                <span style={{ fontSize: 12, lineHeight: 1.55, color: "#F5C542" }}>
                  This wallet is not a Smart Wallet yet. Upgrade it to the MerkleFi implementation to pay gas in USDC through the paymaster.
                </span>
                <button onClick={() => { window.location.href = "/smart-wallet"; }} style={{ padding: "8px 12px", borderRadius: 999, border: "none", background: "var(--accent)", color: "#FFFFFF", fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>Upgrade in Smart Wallet</button>
              </span>
            )}
            {localAddr && (
              <>
                <span style={{ height: 1, background: "var(--border)", margin: "8px 4px" }} />
                <button onClick={() => { setShowBackup(!showBackup); setRevealedKey(""); }} style={rowBtn}>
                  <span style={{ fontSize: 14, fontWeight: 800, color: "var(--text)" }}>Backup local wallet</span>
                  <span style={{ marginLeft: "auto", width: 16, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>{showBackup ? "\u25BE" : "\u203A"}</span>
                </button>
                {showBackup && (
                  <span style={{ display: "flex", flexDirection: "column", gap: 8, padding: "4px 12px 10px" }}>
                    <span style={{ fontSize: 12, lineHeight: 1.55, color: "var(--muted)" }}>
                      This wallet exists only in this browser, encrypted with your password. Save its private key somewhere safe before funding it. Clearing browser data or forgetting the password without a backup loses the funds permanently.
                    </span>
                    <span style={{ fontSize: 12, color: "var(--text)", wordBreak: "break-all" }}>{localAddr}</span>
                    {revealedKey ? (
                      <>
                        <span style={{ fontSize: 12, fontFamily: "monospace", color: "#FF5C5C", background: "rgba(255,92,92,0.08)", border: "1px solid rgba(255,92,92,0.35)", borderRadius: 10, padding: "8px 10px", wordBreak: "break-all" }}>{revealedKey}</span>
                        <span style={{ display: "flex", gap: 6 }}>
                          <button onClick={copyKey} style={{ flex: 1, padding: "9px 12px", borderRadius: 999, border: "none", background: "var(--accent)", color: "#FFFFFF", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>{keyCopied ? "Copied" : "Copy private key"}</button>
                          <button onClick={() => setRevealedKey("")} style={{ padding: "9px 14px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>Hide</button>
                        </span>
                      </>
                    ) : (
                      <button onClick={revealKey} style={{ padding: "9px 12px", borderRadius: 999, border: "1px solid rgba(255,92,92,0.35)", background: "rgba(255,92,92,0.08)", color: "#FF5C5C", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>Reveal private key</button>
                    )}
                  </span>
                )}
              </>
            )}
            {wallets.length > 0 && (
              <>
                <span style={{ height: 1, background: "var(--border)", margin: "8px 4px" }} />
                <button onClick={() => setShowSwitch(!showSwitch)} style={rowBtn}>
                  <span style={{ fontSize: 14, fontWeight: 800, color: "var(--text)" }}>{addr ? "Switch wallet" : "Choose wallet"}</span>
                  <span style={{ marginLeft: "auto", fontSize: 12, color: "var(--muted)" }}>{wallets.length} found</span>
                  <span style={{ width: 16, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>{showSwitch ? "\u25BE" : "\u203A"}</span>
                </button>
                {showSwitch && (
                  <>

                                          {connectError && (
                      <span style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "8px 4px 0", padding: "10px 12px", borderRadius: 12, border: "1px solid rgba(255,92,92,0.35)", background: "rgba(255,92,92,0.08)" }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FF5C5C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 1 }}><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></svg>
                        <span style={{ fontSize: 12, lineHeight: 1.55, color: "#FF8A8A" }}>{connectError}</span>
                      </span>
                    )}
                    <span style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, padding: "4px 4px 0" }}>
                      {visibleWallets.map((w) => (
                        <button key={w.uuid} onClick={() => pickWallet(w)} style={{ display: "flex", alignItems: "center", gap: 8, textAlign: "left", padding: "10px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--surface)", cursor: "pointer", fontFamily: "inherit", minWidth: 0 }}>
                          <img src={w.icon} alt="" width={22} height={22} style={{ borderRadius: 6, flexShrink: 0 }} />
                          <span style={{ fontSize: 13, fontWeight: 800, color: "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{w.name}</span>
                        </button>
                      ))}
                    </span>
                    {wallets.length > 6 && (
                      <button onClick={() => setShowAllWallets(!showAllWallets)} style={{ padding: "8px 10px", borderRadius: 10, border: "none", background: "transparent", color: "var(--accent)", fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
                        {showAllWallets ? "Show less" : "Show all " + wallets.length + " wallets"}
                      </button>
                    )}
                  </>
                )}
              </>
            )}
          </span>
        </span>
      )}
      {vaultAction && (
        <span style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 95 }} onClick={() => setVaultAction("")}>
          <span style={{ background: "var(--surface)", borderRadius: 18, maxWidth: 420, width: "100%", padding: 24, boxShadow: "0 16px 40px rgba(15,35,64,0.2)" }} onClick={(e) => e.stopPropagation()}>
            <span style={{ display: "block", fontSize: 17, fontWeight: 900, color: "var(--text)" }}>{vaultAction === "setup" ? "Encrypt local wallet" : "Unlock local wallet"}</span>
            <span style={{ display: "block", margin: "10px 0 16px", lineHeight: 1.65, color: "var(--text)", fontSize: 14 }}>
              {vaultAction === "setup" ? "Set a password to encrypt the private key stored in this browser. You will enter it each time you reload. If you forget it, only your private key backup can recover the wallet." : "Enter your password to unlock the local wallet for this session."}
            </span>
            <input type="password" value={vaultPassword} onChange={(e) => setVaultPassword(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && vaultAction === "unlock") submitVault(); }} placeholder="Password" autoFocus style={{ width: "100%", padding: "11px 14px", borderRadius: 12, border: "1px solid var(--border)", fontSize: 14, fontFamily: "inherit", boxSizing: "border-box", marginBottom: 10 }} />
            {vaultAction === "setup" && (
              <input type="password" value={vaultPassword2} onChange={(e) => setVaultPassword2(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") submitVault(); }} placeholder="Repeat password" style={{ width: "100%", padding: "11px 14px", borderRadius: 12, border: "1px solid var(--border)", fontSize: 14, fontFamily: "inherit", boxSizing: "border-box", marginBottom: 10 }} />
            )}
            {vaultError && <span style={{ display: "block", marginBottom: 10, fontSize: 13, fontWeight: 700, color: "#FF5C5C" }}>{vaultError}</span>}
            <span style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button onClick={() => setVaultAction("")} style={{ padding: "11px 14px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>Cancel</button>
              <button onClick={submitVault} style={{ padding: "11px 14px", borderRadius: 999, border: "none", background: "var(--accent)", color: "#FFFFFF", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>{vaultAction === "setup" ? "Encrypt wallet" : "Unlock"}</button>
            </span>
          </span>
        </span>
      )}
      {confirmAction && (
        <span style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 90 }} onClick={() => setConfirmAction("")}>
          <span style={{ background: "var(--surface)", borderRadius: 18, maxWidth: 420, width: "100%", padding: 24, boxShadow: "0 16px 40px rgba(15,35,64,0.2)" }} onClick={(e) => e.stopPropagation()}>
            <span style={{ display: "block", fontSize: 17, fontWeight: 900, color: "var(--text)" }}>{confirmAction === "create" ? "Create Merkle local wallet" : "Reveal private key"}</span>
            <span style={{ display: "block", margin: "10px 0 20px", lineHeight: 1.65, color: "var(--text)", fontSize: 14 }}>
              {confirmAction === "create" ? "A Merkle local wallet will be created in this browser. Its private key is stored only on this device. Back it up from the wallet menu before funding it. If you clear browser data without a backup, the funds are lost permanently." : "Anyone with this private key controls the wallet and its funds. Never share it. Reveal it now?"}
            </span>
            <span style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button onClick={() => setConfirmAction("")} style={{ padding: "11px 14px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>Cancel</button>
              <button onClick={async () => { const a = confirmAction; setConfirmAction(""); if (a === "create") { if (!hasLocalVault()) { setPendingAfterVault("create"); setVaultError(""); setVaultAction("setup"); return; } const w = await createLocalWallet(); setLocalAddr(w.address); setLocalWallets(getLocalWallets()); pick("LOCAL"); } else { const lw = getLocalWallet(); if (lw) setRevealedKey(lw.privateKey); } }} style={{ padding: "11px 14px", borderRadius: 999, border: "none", background: confirmAction === "reveal" ? "#FF5C5C" : "var(--accent)", color: "var(--surface)", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>{confirmAction === "create" ? "Create wallet" : "Reveal key"}</button>
            </span>
          </span>
        </span>
      )}    </span>
  );
}

