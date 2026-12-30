"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const LINKS = [
  { href: "/bundler", label: "Bundler" },
  { href: "/batch-sender", label: "Batch Sender" },
  { href: "/sweeper", label: "Sweeper" },
  { href: "/coin-manager", label: "Coin Manager" },
  { href: "/earn", label: "Earn" },
  { href: "/bridge", label: "Bridge" },
  { href: "/smart-wallet", label: "Smart Wallet" },
  { href: "/docs", label: "Docs" },
];



function EarnLabel() { return (<span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "var(--accent)", fontWeight: 800 }}>Earn<span style={{ fontSize: 11 }}>{String.fromCharCode(10022)}</span><span style={{ fontSize: 8, marginLeft: -3, alignSelf: "flex-start" }}>{String.fromCharCode(10022)}</span></span>); }

export function NavLinks() {
  const pathname = usePathname() || "";
  const [open, setOpen] = useState(false);
  if (pathname.startsWith("/docs")) return null;
  return (
    <>
      <span className="mf-nav-links">
        {LINKS.map((l) => {
          const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
          return (
            <Link key={l.href} href={l.href} style={{ color: active ? "var(--accent)" : "var(--muted)", fontWeight: active ? 800 : 700, textDecoration: "none", whiteSpace: "nowrap" }}>
              {l.href === "/earn" ? <EarnLabel /> : l.label}
            </Link>
          );
        })}
      </span>
      <button className="mf-hamburger" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
        <span />
        <span />
        <span />
      </button>
      {open && (
        <div className="mf-mobile-menu">
          {LINKS.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="mf-mobile-menu-item" style={{ color: active ? "var(--accent)" : "var(--text)", fontWeight: active ? 800 : 700 }}>
                {l.href === "/earn" ? <EarnLabel /> : l.label}
                {active && <span style={{ marginLeft: "auto", color: "var(--accent)", fontWeight: 900 }}>{"\u2713"}</span>}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}


