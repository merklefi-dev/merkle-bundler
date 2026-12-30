"use client";

import { useState, useEffect } from "react";

const CHAINS = [
  { id: 421614, name: "Arbitrum Sepolia", rpc: "https://sepolia-rollup.arbitrum.io/rpc", explorer: "https://sepolia.arbiscan.io", live: true },
  { id: 42161, name: "Arbitrum One", rpc: "https://arb1.arbitrum.io/rpc", explorer: "https://arbiscan.io", live: false },
  { id: 46630, name: "Robinhood Testnet", rpc: "https://robinhood-sepolia-rpc.publicnode.com", explorer: "https://explorer.testnet.chain.robinhood.com", live: true },
  { id: 84532, name: "Base Sepolia", rpc: "https://sepolia.base.org", explorer: "https://sepolia.basescan.org", live: true },
  { id: 8453, name: "Base Mainnet", rpc: "https://mainnet.base.org", explorer: "https://basescan.org", live: false },
  { id: 4663, name: "Robinhood Chain Mainnet", rpc: "https://rpc.mainnet.chain.robinhood.com", explorer: "https://robinhoodchain.blockscout.com", live: false },
];

function ChainLogo({ id, size = 22 }: { id: number; size?: number }) {
  if (id === 46630 || id === 4663) {
    return (
      <span style={{ width: size, height: size, borderRadius: "50%", background: "#00C805", color: "var(--surface)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.58, fontWeight: 900, lineHeight: 1, flexShrink: 0 }}>R</span>
    );
  }
  if (id === 8453 || id === 84532) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0, display: "block" }}>
        <rect x="1" y="1" width="22" height="22" rx="5" fill="#0052FF" />
        <rect x="1" y="10.2" width="13" height="3.6" fill="#FFFFFF" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0, display: "block" }}>
      <circle cx="12" cy="12" r="12" fill="#213147" />
      <path d="M12 4.5 L17.5 18 H14.6 L12 11.2 L9.4 18 H6.5 Z" fill="#12AAFF" />
      <path d="M10.1 15.2 H13.9 L12.9 12.6 H11.1 Z" fill="#213147" />
    </svg>
  );
}

export function ChainSelector() {
  const [open, setOpen] = useState(false);
  const [chainId, setChainId] = useState(421614);

  useEffect(() => {
    document.documentElement.dataset.chainTheme = (chainId === 4663 || chainId === 46630) ? "robinhood" : (chainId === 8453 || chainId === 84532) ? "base" : "arbitrum";
  }, [chainId]);


  function prov() {
    return (window as any).__merkleProvider || ((localStorage.getItem("merklefi_wallet_uuid") || localStorage.getItem("merklefi_wallet_rdns")) ? null : (window as any).ethereum);
  }

  useEffect(() => {
    const saved = localStorage.getItem("merklefi-chain");
    if (saved) setChainId(Number(saved));
    const read = () => {
      const eth = prov();
      if (!eth) return;
      eth.request({ method: "eth_chainId" }).then((hex: string) => { const savedId = Number(localStorage.getItem("merklefi-chain")); if (savedId === 4663 || savedId === 46630 || savedId === 8453 || savedId === 84532) return; setChainId(parseInt(hex, 16)); }).catch(() => {});
      eth.on?.("chainChanged", (hex: string) => { const id = parseInt(hex, 16); setChainId(id); localStorage.setItem("merklefi-chain", String(id)); window.dispatchEvent(new CustomEvent("merklefi:chain", { detail: id }));
    if (!CHAINS.find((c) => c.id === id)?.live) return; window.location.reload(); });
    };
    read();
    window.addEventListener("merklefi:wallet", read);
    return () => window.removeEventListener("merklefi:wallet", read);
  }, []);

  async function switchChain(id: number) {
    setOpen(false);
    setChainId(id);
    localStorage.setItem("merklefi-chain", String(id)); window.dispatchEvent(new CustomEvent("merklefi:chain", { detail: id }));
    if (!CHAINS.find((c) => c.id === id)?.live) return;
    const eth = prov(); if (!eth) { window.location.reload(); return; }
    try {
      await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x" + id.toString(16) }] });
    } catch (e: any) {
      if (e.code === 4902) {
        const chain = CHAINS.find((c) => c.id === id);
        if (!chain) return;
        await eth.request({
          method: "wallet_addEthereumChain",
          params: [{ chainId: "0x" + id.toString(16), chainName: chain.name, rpcUrls: [chain.rpc], blockExplorerUrls: [chain.explorer], nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 } }],
        });
      }
    }
    window.location.reload();
  }

  const active = CHAINS.find((c) => c.id === chainId) || CHAINS[0];
  const isUnknown = !CHAINS.find((c) => c.id === chainId);

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={() => setOpen(!open)}
        title={isUnknown ? `Chain ${chainId}` : active.name}
        aria-label={isUnknown ? `Chain ${chainId}` : active.name}
        style={{ padding: "7px 10px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}
      >
        {isUnknown ? (
          <span style={{ width: 22, height: 22, borderRadius: "50%", background: "#FEECEC", color: "#D92D20", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 900 }}>!</span>
        ) : (
          <ChainLogo id={active.id} />
        )}
        <span style={{ display: "inline-block", width: 7, height: 7, borderRight: "2px solid var(--muted)", borderBottom: "2px solid var(--muted)", transform: open ? "rotate(225deg)" : "rotate(45deg)", transition: "transform .25s ease" }} />
      </button>

      {open && (
        <div style={{ position: "absolute", right: 0, top: 46, width: 232, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, boxShadow: "0 16px 40px rgba(15,35,64,0.14)", overflow: "hidden", zIndex: 50, padding: 6 }}>
          {CHAINS.filter((c) => c.id === 421614 || c.id === 46630 || c.id === 84532).map((c) => (
            <button
              key={c.id}
              onClick={() => switchChain(c.id)}
              className="mf-tools-item"
              style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 12px", border: "none", borderRadius: 10, background: "transparent", cursor: "pointer", fontWeight: c.id === chainId ? 800 : 600, textAlign: "left", color: "var(--text)", fontSize: 14, fontFamily: "inherit" }}
            >
              <ChainLogo id={c.id} size={20} />
              <span style={{ flex: 1 }}>{c.name}</span>
              {!c.live && <span style={{ fontSize: 10, fontWeight: 800, color: "var(--muted)", border: "1px solid var(--border)", borderRadius: 999, padding: "2px 7px" }}>SOON</span>}
              {c.id === chainId && <span style={{ color: "var(--accent)", fontWeight: 900 }}>{"\u2713"}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

