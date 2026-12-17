import "./globals.css";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChainSelector } from "../components/ChainSelector";
import { WalletBar } from "../components/WalletBar";

export const metadata = {
  title: "MerkleFi — The Execution Layer for Every Transaction",
  description:
    "Bundle swaps, liquidity, token launches, and transfers into one transaction on Arbitrum. Preview every action, then execute once.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          padding: 0,
          background: "#FDFBF6",
          fontFamily: "'Manrope', system-ui, -apple-system, sans-serif",
          color: "#0F2340",
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "16px 24px",
            borderBottom: "1px solid #E2E4E8",
            background: "#FDFBF6",
            position: "sticky",
            top: 0,
            zIndex: 50,
          }}
        >
          <Link href="/" style={{ textDecoration: "none", flexShrink: 0 }}>
            <span style={{ fontWeight: 800, fontSize: 22, letterSpacing: "0.18em" }}>
              <span style={{ color: "#0F2340" }}>MERKLE</span>
              <span style={{ color: "#2561E5" }}>FI</span>
            </span>
          </Link>

          <nav
            style={{
              display: "flex",
              alignItems: "center",
              gap: 24,
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            <Link href="/" style={{ color: "#687487", textDecoration: "none", whiteSpace: "nowrap" }}>
              Home
            </Link>
            <Link href="/bundler" style={{ color: "#0F2340", textDecoration: "none", whiteSpace: "nowrap" }}>
              Bundler
            </Link>
            <Link href="/batch-sender" style={{ color: "#687487", textDecoration: "none", whiteSpace: "nowrap" }}>
              Batch Sender
            </Link>
            <Link href="/coin-creator" style={{ color: "#687487", textDecoration: "none", whiteSpace: "nowrap" }}>
              Coin Creator
            </Link>
            <span
              title="Coming soon"
              style={{ color: "#687487", opacity: 0.55, whiteSpace: "nowrap", cursor: "default" }}
            >
              Coin Manager
            </span>
            <ChainSelector />
            <WalletBar />
          </nav>
        </header>

        <main>{children}</main>
      </body>
    </html>
  );
}