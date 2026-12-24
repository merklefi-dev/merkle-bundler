"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/landing.html", label: "Home" },
  { href: "/bundler", label: "Bundler" },
  { href: "/batch-sender", label: "Batch Sender" },
  { href: "/coin-manager", label: "Coin Manager" },
  { href: "/vanity-generator", label: "Vanity Generator" },
  { href: "/docs", label: "Docs" },
];

export function NavLinks() {
  const pathname = usePathname() || "";
  if (pathname.startsWith("/docs")) return null;
  return (
    <>
      {LINKS.map((l) => {
        if (l.href === "") {
          return (
            <span key={l.label} style={{ color: "#687487", fontWeight: 700, whiteSpace: "nowrap", opacity: 0.55, display: "flex", alignItems: "center", gap: 6 }}>
              {l.label}
              <span style={{ fontSize: 10, fontWeight: 800, color: "#2561E5", background: "#EEF3FE", padding: "2px 7px", borderRadius: 999 }}>SOON</span>
            </span>
          );
        }
        const active = pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            style={{ color: active ? "#2561E5" : "#687487", fontWeight: active ? 800 : 700, textDecoration: "none", whiteSpace: "nowrap" }}
          >
            {l.label}
          </Link>
        );
      })}
    </>
  );
}