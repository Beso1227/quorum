"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { onAnimationFrame } from "@/lib/motion-clock";

/**
 * Lenis smooth scrolling with in-page anchor handling.
 * Completely bypassed when the user prefers reduced motion.
 */
export default function SmoothScroll({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true,
      wheelMultiplier: 1,
    });

    const stopFrames = onAnimationFrame((time) => {
      lenis.raf(time);
    });

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = event.target as Element | null;
      const anchor = target?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const hash = anchor.getAttribute("href");
      if (!hash || hash === "#") return;
      const element = document.querySelector(hash);
      if (!element) return;
      event.preventDefault();
      // Sections carry `scroll-margin-top` (see globals.css), which Lenis
      // subtracts automatically — so no extra offset is needed here.
      lenis.scrollTo(element as HTMLElement, { duration: 1.15 });
      history.replaceState(null, "", hash);
    };

    document.addEventListener("click", onClick);
    return () => {
      stopFrames();
      document.removeEventListener("click", onClick);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
