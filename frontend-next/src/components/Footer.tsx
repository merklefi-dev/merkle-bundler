"use client";

import { useEffect, useState } from "react";
import { CHAINS_BY_ID, selectedChainId } from "../lib/chain";
import { getContracts } from "../lib/contracts";

const ZERO = "0x0000000000000000000000000000000000000000";

const iconProps = {
  width: 20, height: 20, viewBox: "0 0 24 24", fill: "none",
  stroke: "currentColor", strokeWidth: 2,
  strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
};

const circle = {
  display: "inline-flex", alignItems: "center", justifyContent: "center",
  width: 44, height: 44, borderRadius: "50%",
  border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)",
} as const;

export function Footer() {
  const [chainId, setChainId] = useState(421614);

  useEffect(() => {
    const raw = Number(localStorage.getItem("merklefi-chain")); const map: Record<number, number> = { 42161: 421614, 4663: 46630, 8453: 84532 }; setChainId(map[raw] || (CHAINS_BY_ID[raw] ? raw : selectedChainId()));
    const onChain = (e: Event) => { const id = (e as CustomEvent<number>).detail; const map: Record<number, number> = { 42161: 421614, 4663: 46630, 8453: 84532 }; setChainId(map[id] || id); };
    window.addEventListener("merklefi:chain", onChain);
    return () => window.removeEventListener("merklefi:chain", onChain);
  }, []);

  const chain = CHAINS_BY_ID[chainId] || CHAINS_BY_ID[421614];
  const c = getContracts(chain.id);
  const contracts = [
    { name: "MerkleBundler", address: c.bundler, code: true },
    { name: "TokenFactory", address: c.tokenFactory, code: true },
    { name: "Paymaster", address: c.paymaster, code: true },
    { name: "Treasury", address: c.treasury, code: false },
  ].filter((x) => x.address && x.address !== ZERO);

  return (
    <footer style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 24, padding: "40px 32px" }}>
        <div>
          <p style={{ margin: 0, fontSize: 18, fontWeight: 800, letterSpacing: "0.18em" }}>
            MERKLE<span style={{ color: "var(--accent)" }}>FI</span>
          </p>
          <p style={{ margin: "8px 0 0", fontSize: 14, color: "var(--muted)" }}>&copy; MERKLEFI. All rights reserved.</p>
        </div>
        <div style={{ fontSize: 14 }}>
          <p style={{ margin: 0, fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted)" }}>
            Contracts &middot; {chain.name}
          </p>
          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
            {contracts.map((x) => (
              <a key={x.name} href={`${chain.explorer}/address/${x.address}${x.code ? "#code" : ""}`}
                target="_blank" rel="noopener noreferrer"
                style={{ fontWeight: 600, color: "var(--text)", textDecoration: "none" }}>
                {x.name} <span style={{ fontWeight: 400, color: "var(--muted)" }}>{x.address}</span>
              </a>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <a href="https://x.com/MerkleFI" target="_blank" rel="noopener noreferrer" style={circle}>
            <svg {...iconProps}><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" /></svg>
          </a>
          <a href="https://github.com/merklefi-dev" target="_blank" rel="noopener noreferrer" style={circle}>
            <svg {...iconProps}>
              <path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />
              <path d="M7 9.5c-1 0.5-1.5 1-1.5 2" />
            </svg>
          </a>
          <span title="Discord link coming soon" style={{ ...circle, cursor: "not-allowed", opacity: 0.6 }}>
            <svg {...iconProps}>
              <line x1="6" y1="11" x2="10" y2="11" /><line x1="8" y1="9" x2="8" y2="13" />
              <line x1="15" y1="12" x2="15.01" y2="12" /><line x1="18" y1="10" x2="18.01" y2="10" />
              <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />
            </svg>
          </span>
        </div>
      </div>
    </footer>
  );
}
