import type { CSSProperties } from "react";

export const FONT = "'MF Digits', 'Manrope', system-ui, -apple-system, sans-serif";
export const NAVY = "#0F2340";
export const BLUE = "#2561E5";
export const MUTED = "#687487";
export const PAGE_BG = "#FDFBF6";

export const PAGE: CSSProperties = {
  minHeight: "100vh", width: "100%", background: PAGE_BG, color: NAVY,
  colorScheme: "light", fontFamily: FONT,
};

export const CONTAINER: CSSProperties = {
  maxWidth: 1280, margin: "0 auto", padding: "28px 32px 72px",
};

export const HERO_TITLE: CSSProperties = {
  fontSize: 58, lineHeight: 1.04, fontWeight: 800, margin: "22px 0 0",
  color: NAVY, letterSpacing: "-0.03em",
};

export const HERO_DESC: CSSProperties = {
  color: "#5B6B82", fontSize: 17, marginTop: 18, lineHeight: 1.65, maxWidth: 640,
};

export const CARD: CSSProperties = {
  border: "1px solid #E2E4E8", borderRadius: 24, padding: 24, background: "#FFFFFF",
  boxShadow: "0 12px 32px rgba(15,35,64,0.06)", boxSizing: "border-box",
};

export const INPUT: CSSProperties = {
  width: "100%", padding: "14px 16px", borderRadius: 14, border: "1px solid #D9DEE7",
  boxSizing: "border-box", marginTop: 6, background: "#FFFFFF", color: NAVY,
  fontSize: 14, outline: "none", fontFamily: FONT,
};

export const LABEL: CSSProperties = {
  display: "block", marginTop: 16, fontSize: 12, fontWeight: 800,
  letterSpacing: "0.08em", textTransform: "uppercase", color: MUTED,
};

export const HINT: CSSProperties = {
  marginTop: 7, fontSize: 12.5, fontWeight: 600, color: "#8A97AB", lineHeight: 1.5,
};

export const BTN_PRIMARY: CSSProperties = {
  padding: "14px 32px", borderRadius: 999, border: "none", background: BLUE,
  color: "#FFFFFF", fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: FONT,
};

export const BTN_PRIMARY_BLOCK: CSSProperties = {
  ...BTN_PRIMARY, width: "100%", padding: 17, fontSize: 16, boxSizing: "border-box",
};

export const BTN_OUTLINE: CSSProperties = {
  padding: "11px 18px", borderRadius: 999, border: "1px solid #D9DEE7",
  background: "#FFFFFF", color: NAVY, cursor: "pointer", fontWeight: 700,
  fontFamily: FONT, fontSize: 14,
};

export const BTN_OUTLINE_BLOCK: CSSProperties = {
  ...BTN_OUTLINE, width: "100%", padding: 17, fontSize: 16, fontWeight: 800,
  boxSizing: "border-box",
};
