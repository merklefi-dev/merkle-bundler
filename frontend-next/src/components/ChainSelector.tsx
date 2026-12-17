"use client";

import { useState, useEffect } from "react";

const CHAINS = [
  {
    id: 421614,
    name: "Arbitrum Sepolia",
    rpc: "https://sepolia-rollup.arbitrum.io/rpc",
    explorer: "https://sepolia.arbiscan.io",
  },
  {
    id: 42161,
    name: "Arbitrum One",
    rpc: "https://arb1.arbitrum.io/rpc",
    explorer: "https://arbiscan.io",
  },
  {
    id: 46630,
    name: "Robinhood Testnet",
    rpc: "https://rpc.testnet.chain.robinhood.com",
    explorer: "https://explorer.testnet.chain.robinhood.com",
  },
  {
    id: 4663,
    name: "Robinhood Mainnet",
    rpc: "https://rpc.mainnet.chain.robinhood.com",
    explorer: "https://robinhoodchain.blockscout.com",
  },
];

export function ChainSelector() {
  const [open, setOpen] = useState(false);
  const [chainId, setChainId] = useState(421614);

  useEffect(() => {
    const saved = localStorage.getItem("merklefi-chain");
    if (saved) setChainId(Number(saved));
    if ((window as any).ethereum) {
      (window as any).ethereum.request({ method: "eth_chainId" }).then((hex: string) => {
        setChainId(parseInt(hex, 16));
      });
      (window as any).ethereum.on("chainChanged", (hex: string) => {
        setChainId(parseInt(hex, 16));
      });
    }
  }, []);

  async function switchChain(id: number) {
    setOpen(false);
    setChainId(id);
    localStorage.setItem("merklefi-chain", String(id));

    if (!(window as any).ethereum) return;

    try {
      await (window as any).ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0x" + id.toString(16) }],
      });
    } catch (e: any) {
      if (e.code === 4902) {
        const chain = CHAINS.find((c) => c.id === id);
        if (!chain) return;
        await (window as any).ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: "0x" + id.toString(16),
            chainName: chain.name,
            rpcUrls: [chain.rpc],
            blockExplorerUrls: [chain.explorer],
            nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
          }],
        });
      }
    }
  }

  const active = CHAINS.find((c) => c.id === chainId) || CHAINS[0];
  const isUnknown = !CHAINS.find((c) => c.id === chainId);

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={() => setOpen(!open)}
        style={{ padding: "8px 14px", borderRadius: 999, border: "1px solid #E2E4E8", background: "#EAF0FE", color: "#2561E5", cursor: "pointer", fontWeight: 800, fontSize: 14, fontFamily: "inherit", whiteSpace: "nowrap" }}
      >
        {isUnknown ? `Chain ${chainId}` : active.name} ▾
      </button>

      {open && (
        <div style={{ position: "absolute", right: 0, top: 42, width: 220, background: "#fff", border: "1px solid #E2E4E8", borderRadius: 12, boxShadow: "0 8px 24px rgba(0,0,0,0.08)", overflow: "hidden", zIndex: 50 }}>
          {CHAINS.map((c) => (
            <button
              key={c.id}
              onClick={() => switchChain(c.id)}
              style={{ display: "flex", justifyContent: "space-between", width: "100%", padding: "12px 14px", border: "none", background: c.id === chainId ? "#FDFBF6" : "#fff", cursor: "pointer", fontWeight: c.id === chainId ? 800 : 600, textAlign: "left", color: "#0F2340" }}
            >
              {c.name}
              {c.id === chainId && <span>✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}