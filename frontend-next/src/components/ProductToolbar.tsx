"use client";
import { usePathname } from "next/navigation";
import { ChainSelector } from "./ChainSelector";
import { WalletBar } from "./WalletBar";

const PRODUCT = ["/bundler", "/batch-sender", "/sweeper", "/coin-manager"];

export function ProductToolbar() {
  const pathname = usePathname() || "";
  if (!PRODUCT.some((p) => pathname.startsWith(p))) return null;
  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", padding: "20px 32px 0", display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 12 }}>
      <ChainSelector />
      <WalletBar />
    </div>
  );
}