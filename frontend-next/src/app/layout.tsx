import "./globals.css";
import Link from "next/link";
import type { ReactNode } from "react";
import { NavLinks } from "../components/NavLinks";
import { HeaderActions } from "../components/HeaderActions";
import { ProductToolbar } from "../components/ProductToolbar";


import { Footer } from "../components/Footer";
import { ScrollReveal } from "../components/ScrollReveal";

export const metadata = {
  title: "MerkleFi - The Execution Layer for Every Transaction",
  description:
    "Bundle swaps, liquidity, token launches, and transfers into one transaction on Arbitrum. Preview every action, then execute once.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{var c=localStorage.getItem('merklefi-chain');var r=(c==='4663'||c==='46630');document.documentElement.dataset.chainTheme=r?'robinhood':(c==='8453'||c==='84532')?'base':'arbitrum';document.documentElement.dataset.mode=localStorage.getItem('merklefi_mode')||(r?'light':'dark')}catch(e){}" }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body
        style={{
          margin: 0,
          padding: 0,
          background: "var(--bg)",
          fontFamily: "'Manrope', system-ui, -apple-system, sans-serif",
          color: "var(--text)",
          display: "flex",
          flexDirection: "column",
          minHeight: "100vh",
        }}
      >
        <ScrollReveal />
        <header
          style={{
            borderBottom: "1px solid var(--border)",
            background: "rgba(var(--bg-rgb),0.92)",
            position: "sticky",
            top: 0,
            zIndex: 50,
          }}
        >
          <div className="mf-header-inner" style={{ maxWidth: 1280, margin: "0 auto", display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 16, padding: "16px 32px" }}>
          <Link href="/" style={{ textDecoration: "none", flexShrink: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <img src="/merklefi-mark.png" alt="" className="mf-logo-mark" style={{ height: 24, width: "auto", display: "block" }} />
            <span className="mf-logo-text" style={{ fontWeight: 800, fontSize: 24, letterSpacing: "0.06em" }}>
              <span style={{ color: "var(--text)" }}>MERKLE</span>
              <span style={{ color: "var(--accent)" }}>FI</span>
            </span>
          </Link>

          <nav
            style={{
              display: "flex",
              alignItems: "center",
              gap: 18,
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            <NavLinks />
            
            
          </nav>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 12 }}><HeaderActions /></div>
          </div>
        </header>

        <main style={{ flex: 1 }}>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
