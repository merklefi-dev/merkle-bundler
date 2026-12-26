import type { CSSProperties } from "react";

export const FONT = "'MF Digits', 'Manrope', system-ui, -apple-system, sans-serif";
export const NAVY = "#F5F7FA";
export const BLUE = "#2EA8FF";
export const MUTED = "#9BA3AF";
export const PAGE_BG = "#050506";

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
  color: "#9BA3AF", fontSize: 17, marginTop: 18, lineHeight: 1.65, maxWidth: 640,
};

export const CARD: CSSProperties = {
  border: "1px solid #1E2023", borderRadius: 16, padding: 20, background: "#0D0E10",
  boxShadow: "none", boxSizing: "border-box", color: "#F5F7FA",
};

export const INPUT: CSSProperties = {
  width: "100%", padding: "14px 16px", borderRadius: 14, border: "1px solid #26282C",
  boxSizing: "border-box", marginTop: 6, background: "#050506", color: "#F5F7FA",
  fontSize: 14, outline: "none", fontFamily: FONT,
};

export const LABEL: CSSProperties = {
  display: "block", marginTop: 16, fontSize: 12, fontWeight: 800,
  letterSpacing: "0.08em", textTransform: "uppercase", color: "#9BA3AF",
};

export const HINT: CSSProperties = {
  marginTop: 7, fontSize: 12.5, fontWeight: 600, color: "#9BA3AF", lineHeight: 1.5,
};

export const BTN_PRIMARY: CSSProperties = {
  padding: "14px 32px", borderRadius: 999, border: "none", background: BLUE,
  color: "#FFFFFF", fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: FONT,
};

export const BTN_PRIMARY_BLOCK: CSSProperties = {
  ...BTN_PRIMARY, width: "100%", padding: 17, fontSize: 16, boxSizing: "border-box",
};

export const BTN_OUTLINE: CSSProperties = {
  padding: "11px 18px", borderRadius: 999, border: "1px solid #26282C",
  background: "#0D0E10", color: "#F5F7FA", cursor: "pointer", fontWeight: 700,
  fontFamily: FONT, fontSize: 14,
};

export const BTN_OUTLINE_BLOCK: CSSProperties = {
  ...BTN_OUTLINE, width: "100%", padding: 17, fontSize: 16, fontWeight: 800,
  boxSizing: "border-box",
};
