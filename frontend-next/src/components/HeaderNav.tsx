"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavLinks } from "./NavLinks";
import { HeaderActions } from "./HeaderActions";

export function HeaderNav() {
  const pathname = usePathname();
  if (pathname && pathname.startsWith("/docs")) {
    return (
      <Link
        href="/landing.html"
        className="mf-btn"
        style={{
          textDecoration: "none",
          background: "#2561E5",
          color: "#fff",
          fontWeight: 800,
          fontSize: 14,
          padding: "10px 20px",
          borderRadius: 999,
          whiteSpace: "nowrap",
        }}
      >
        Back Home
      </Link>
    );
  }
  return (
    <>
      <NavLinks />
      <HeaderActions />
    </>
  );
}