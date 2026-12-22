"use client";
import { useEffect } from "react";

export function ScrollReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); } });
      },
      { threshold: 0 }
    );

    const scan = () => {
      document.querySelectorAll<HTMLElement>("main > div > div > div").forEach((d) => {
        const txt = d.textContent || "";
        if (txt.includes("Step ") && txt.includes("Remove")) d.classList.add("mf-action-card");
      });
      const els = Array.from(
        document.querySelectorAll<HTMLElement>("main > div > div > *")
      ).filter((el) => !el.classList.contains("mf-reveal") && el.tagName !== "BUTTON" && !el.querySelector("input, textarea, select, button"));
      els.forEach((el, i) => {
        el.classList.add("mf-reveal");
        if (i % 2 === 1) el.classList.add("from-right");
        el.style.transitionDelay = `${(i % 4) * 0.08}s`;
        io.observe(el);
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) el.classList.add("is-visible");
      });
    };

      document.querySelectorAll<HTMLButtonElement>("main button").forEach((b) => {
        b.classList.add("mf-btn");
        if ((b.textContent || "").trim().endsWith("+")) b.classList.add("mf-action-btn");
      });
    scan();
    const main = document.querySelector("main");
    const mo = new MutationObserver(() => { scan(); document.querySelectorAll<HTMLButtonElement>("main button").forEach((b) => { b.classList.add("mf-btn"); if ((b.textContent || "").trim().endsWith("+")) b.classList.add("mf-action-btn"); }); });
    if (main) mo.observe(main, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);
  return null;
}