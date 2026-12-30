"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChainSelector } from "./ChainSelector";
import { WalletBar } from "./WalletBar";
import { ModeToggle } from "./ModeToggle";

export function HeaderActions() {
  const pathname = usePathname() || "";
  if (pathname.startsWith("/docs")) {
    return (
      <Link href="/" className="mf-btn" style={{ textDecoration: "none", background: "var(--accent)", color: "#FFFFFF", fontWeight: 800, fontSize: 14, padding: "10px 20px", borderRadius: 999, whiteSpace: "nowrap" }}>
        Back Home
      </Link>
    );
  }
  return (
    <>
      <ModeToggle />
      <ChainSelector />
      <WalletBar />
    </>
  );
}