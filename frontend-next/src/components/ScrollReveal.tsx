"use client";
import { useLayoutEffect } from "react";

export function ScrollReveal() {
  useLayoutEffect(() => {
    if (window.innerWidth < 900) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(
      document.querySelectorAll<HTMLElement>("main > div > div > *")
    ).filter(
      (el) =>
        el.tagName !== "BUTTON" &&
        !el.querySelector("input, textarea, select, button")
    );
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    els.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight) return;
      el.classList.add("mf-reveal");
      io.observe(el);
    });
    return () => io.disconnect();
  }, []);
  return null;
}
