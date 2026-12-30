import type { CSSProperties } from "react";

export const FONT = "'MF Digits', 'Manrope', system-ui, -apple-system, sans-serif";
export const NAVY = "var(--text)";
export const BLUE = "var(--accent)";
export const MUTED = "var(--muted)";
export const PAGE_BG = "var(--bg)";

export const PAGE: CSSProperties = {
  minHeight: "100vh", width: "100%", background: PAGE_BG, color: NAVY,
  colorScheme: "dark", fontFamily: FONT,
};

export const CONTAINER: CSSProperties = {
  maxWidth: 1280, margin: "0 auto", padding: "28px 32px 72px",
};

export const HERO_TITLE: CSSProperties = {
  fontSize: 44, lineHeight: 1.04, fontWeight: 800, margin: "22px 0 0",
  color: NAVY, letterSpacing: "-0.03em",
};

export const HERO_DESC: CSSProperties = {
  color: "var(--muted)", fontSize: 17, marginTop: 18, lineHeight: 1.65, maxWidth: 640,
};

export const CARD: CSSProperties = {
  border: "1px solid var(--border)", borderRadius: 16, padding: 20, background: "var(--surface)",
  boxShadow: "none", boxSizing: "border-box", color: "var(--text)",
};

export const INPUT: CSSProperties = {
  width: "100%", padding: "14px 16px", borderRadius: 14, border: "1px solid var(--surface-2)",
  boxSizing: "border-box", marginTop: 6, background: "var(--bg)", color: "var(--text)",
  fontSize: 14, outline: "none", fontFamily: FONT,
};

export const LABEL: CSSProperties = {
  display: "block", marginTop: 16, fontSize: 12, fontWeight: 800,
  letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted)",
};

export const HINT: CSSProperties = {
  marginTop: 7, fontSize: 12.5, fontWeight: 600, color: "var(--muted)", lineHeight: 1.5,
};

export const BTN_PRIMARY: CSSProperties = {
  padding: "14px 32px", borderRadius: 999, border: "none", background: BLUE,
  color: "#FFFFFF", fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: FONT,
};

export const BTN_PRIMARY_BLOCK: CSSProperties = {
  ...BTN_PRIMARY, width: "100%", padding: 17, fontSize: 16, boxSizing: "border-box",
};

export const BTN_OUTLINE: CSSProperties = {
  padding: "11px 18px", borderRadius: 999, border: "1px solid var(--surface-2)",
  background: "var(--surface)", color: "var(--text)", cursor: "pointer", fontWeight: 700,
  fontFamily: FONT, fontSize: 14,
};

export const BTN_OUTLINE_BLOCK: CSSProperties = {
  ...BTN_OUTLINE, width: "100%", padding: 17, fontSize: 16, fontWeight: 800,
  boxSizing: "border-box",
};
