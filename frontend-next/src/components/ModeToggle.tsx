"use client";
import { useEffect, useState } from "react";

export function ModeToggle() {
  const [mode, setMode] = useState("dark");
  useEffect(() => { setMode(document.documentElement.dataset.mode || "dark"); }, []);
  function toggle() {
    const next = mode === "light" ? "dark" : "light";
    document.documentElement.dataset.mode = next;
    try { localStorage.setItem("merklefi_mode", next); } catch {}
    setMode(next);
  }
  return (
    <button type="button" onClick={toggle} title="Toggle light / dark" style={{ width: 38, height: 38, borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 16, cursor: "pointer", flexShrink: 0 }}>
      {String.fromCharCode(mode === "light" ? 9790 : 9728)}
    </button>
  );
}
