"use client";
import { useEffect } from "react";

export function ScrollReveal() {
  useEffect(() => {
    if (window.innerWidth < 900) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); } });
      },
      { threshold: 0 }
    );
    const force = () => {
      document.querySelectorAll<HTMLElement>(".mf-reveal:not(.is-visible)").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) el.classList.add("is-visible");
      });
    };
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
      });
      document.querySelectorAll<HTMLButtonElement>("main button").forEach((b) => {
        b.classList.add("mf-btn");
        if ((b.textContent || "").trim().endsWith("+")) b.classList.add("mf-action-btn");
      });
      force();
    };
    scan();
    const main = document.querySelector("main");
    const mo = new MutationObserver(scan);
    if (main) mo.observe(main, { childList: true, subtree: true });
    window.addEventListener("scroll", force, { passive: true });
    const t = setInterval(force, 600);
    return () => { io.disconnect(); mo.disconnect(); window.removeEventListener("scroll", force); clearInterval(t); };
  }, []);
  return null;
}