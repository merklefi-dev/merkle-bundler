"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/bundler", label: "Bundler" },
  { href: "/batch-sender", label: "Batch Sender" },
  { href: "/coin-manager", label: "Coin Manager" },
  { href: "/earn", label: "Earn" },
  { href: "/bridge", label: "Bridge" },
  { href: "/smart-wallet", label: "Smart Wallet" },
  { href: "/docs", label: "Docs" },
];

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
            <Link key={l.href} href={l.href} style={{ color: active ? "#2561E5" : "#687487", fontWeight: active ? 800 : 700, textDecoration: "none", whiteSpace: "nowrap" }}>
              {l.label}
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
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="mf-mobile-menu-item" style={{ color: active ? "#2561E5" : "#0F2340", fontWeight: active ? 800 : 700 }}>
                {l.label}
                {active && <span style={{ marginLeft: "auto", color: "#2561E5", fontWeight: 900 }}>{"\u2713"}</span>}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}


