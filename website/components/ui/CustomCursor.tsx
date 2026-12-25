"use client";

import { useEffect, useRef } from "react";
import { onAnimationFrame } from "@/lib/motion-clock";

type CursorTone = "cream" | "brown";

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

// Fixed Warp tokens (match --color-cream / --color-carbon in globals.css).
const CREAM = [247, 245, 240] as const;
const BROWN = [43, 38, 34] as const;

const CUSTOM_CURSOR_CLASS = "has-custom-cursor";
const SUSPEND_EVENT = "quorum:cursor-suspend";
const RESUME_EVENT = "quorum:cursor-resume";
const INTERACTIVE_SELECTOR = [
  "a[href]",
  "button",
  "summary",
  "select",
  "input",
  "textarea",
  "label",
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  "[data-cursor-hover]",
].join(", ");

// While moving, sample the surface at ~30 Hz (enough to feel immediate across
// section boundaries). While still, re-check occasionally for scrolling,
// hover transitions or late layout changes without doing work every frame.
const SAMPLE_INTERVAL_MS = 32;
const IDLE_SAMPLE_MS = 250;

// The arrow SVG is 24x28 CSS px with a 24x28 viewBox; its tip sits at (1.8, 1.8)
// in that space. Translating by x - TIP / y - TIP puts the tip on the pointer.
const ARROW_TIP = 1.8;

function channelToLinear(channel: number) {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
}

function luminance({ r, g, b }: { r: number; g: number; b: number }) {
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

function contrast(a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Pick whichever brand tone has more contrast against the sampled surface. */
function pickTone(surface: Rgba): CursorTone {
  const background = { r: surface.r, g: surface.g, b: surface.b };
  const cream = contrast(background, { r: CREAM[0], g: CREAM[1], b: CREAM[2] });
  const brown = contrast(background, { r: BROWN[0], g: BROWN[1], b: BROWN[2] });
  return cream >= brown ? "cream" : "brown";
}

export default function CustomCursor() {
  const rootRef = useRef<HTMLDivElement>(null);
  const arrowRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const arrow = arrowRef.current;
    if (!root || !arrow) return;
    const rootEl: HTMLDivElement = root;
    const arrowEl: SVGSVGElement = arrow;

    const html = document.documentElement;

    // Resolve any computed CSS colour (rgb/rgba, color(srgb ...), color-mix
    // output, etc.) through a 1px canvas, with a cache for repeated surfaces.
    const probe = document.createElement("canvas");
    probe.width = 1;
    probe.height = 1;
    const probeCtx = probe.getContext("2d", { willReadFrequently: true });
    const colorCache = new Map<string, Rgba | null>();

    function parseCssColor(value: string): Rgba | null {
      if (!value || value === "transparent" || value === "rgba(0, 0, 0, 0)") return null;
      const cached = colorCache.get(value);
      if (cached !== undefined) return cached;

      let parsed: Rgba | null = null;
      if (probeCtx) {
        probeCtx.clearRect(0, 0, 1, 1);
        probeCtx.fillStyle = "#000";
        probeCtx.fillStyle = value;
        probeCtx.fillRect(0, 0, 1, 1);
        const [r, g, b, alpha] = probeCtx.getImageData(0, 0, 1, 1).data;
        if (alpha > 0) parsed = { r, g, b, a: alpha / 255 };
      }
      colorCache.set(value, parsed);
      return parsed;
    }

    function readSurface(px: number, py: number): { tone: CursorTone; interactive: boolean } {
      const stack = document.elementsFromPoint(px, py);
      const top = stack[0] ?? null;
      const interactive = Boolean(top?.closest(INTERACTIVE_SELECTOR));

      // Compose every background layer under the pointer, topmost first, until
      // the sampled colour is opaque. This handles cards with translucent
      // paper/carbon fills over their section background.
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (const element of stack) {
        const color = parseCssColor(getComputedStyle(element).backgroundColor);
        if (!color || color.a <= 0) continue;
        const weight = color.a * (1 - a);
        if (weight <= 0) continue;
        r += color.r * weight;
        g += color.g * weight;
        b += color.b * weight;
        a += weight;
        if (a >= 0.999) break;
      }

      if (a < 0.999) {
        const body = parseCssColor(getComputedStyle(document.body).backgroundColor);
        const fallback = body ?? { r: BROWN[0], g: BROWN[1], b: BROWN[2], a: 1 };
        const weight = 1 - a;
        r += fallback.r * weight;
        g += fallback.g * weight;
        b += fallback.b * weight;
      }

      return { tone: pickTone({ r, g, b, a: 1 }), interactive };
    }

    let x = -1;
    let y = -1;
    let renderedX = Number.NaN;
    let renderedY = Number.NaN;
    let shown = false;
    let suspended = false;
    let inside = false;
    let pressed = false;
    let hovering = false;
    let tone: CursorTone | null = null;
    let pointerMoved = false;
    let forceSample = true;
    let lastSample = Number.NEGATIVE_INFINITY;
    let stopFrames: (() => void) | null = null;

    function applyArrow() {
      if (x === renderedX && y === renderedY) return;
      renderedX = x;
      renderedY = y;
      arrowEl.style.transform = `translate3d(${x - ARROW_TIP}px, ${y - ARROW_TIP}px, 0)`;
    }

    function setTone(next: CursorTone) {
      if (tone === next) return;
      tone = next;
      rootEl.dataset.color = next;
    }

    function setHover(next: boolean) {
      if (hovering === next) return;
      hovering = next;
      rootEl.dataset.hover = next ? "true" : "false";
    }

    function setPressed(next: boolean) {
      if (pressed === next) return;
      pressed = next;
      rootEl.dataset.pressed = next ? "true" : "false";
    }

    function sample(now: number) {
      const surface = readSurface(x, y);
      setTone(surface.tone);
      setHover(surface.interactive);
      lastSample = now;
    }

    function tick(now: number) {
      if (!shown) {
        // First frame after activation: measure before revealing so the cursor
        // never flashes the wrong polarity on a light page or dark band.
        sample(now);
        applyArrow();
        rootEl.dataset.pressed = pressed ? "true" : "false";
        html.classList.add(CUSTOM_CURSOR_CLASS);
        shown = true;
        pointerMoved = false;
        forceSample = false;
        return;
      }

      applyArrow();

      if (
        forceSample ||
        (pointerMoved && now - lastSample >= SAMPLE_INTERVAL_MS) ||
        now - lastSample >= IDLE_SAMPLE_MS
      ) {
        sample(now);
        forceSample = false;
        pointerMoved = false;
      }
    }

    function startFrames() {
      if (stopFrames) return;
      stopFrames = onAnimationFrame(tick);
    }

    function deactivate() {
      if (stopFrames) {
        stopFrames();
        stopFrames = null;
      }
      if (!shown) return;
      shown = false;
      pointerMoved = false;
      setHover(false);
      setPressed(false);
      html.classList.remove(CUSTOM_CURSOR_CLASS);
    }

    function onPointerMove(event: PointerEvent) {
      // Touch and pen keep the native interaction; only a mouse gets the
      // custom arrow. Leaving the class off restores the native cursor.
      if (event.pointerType && event.pointerType !== "mouse") {
        inside = false;
        deactivate();
        return;
      }
      inside = true;
      x = event.clientX;
      y = event.clientY;
      pointerMoved = true;
      if (!shown && !suspended) {
        // Start the loop; the first tick samples the surface before revealing.
        forceSample = true;
        startFrames();
      }
    }

    function onPointerDown(event: PointerEvent) {
      if (event.pointerType && event.pointerType !== "mouse") {
        inside = false;
        deactivate();
        return;
      }
      if (!shown) return;
      setPressed(true);
      forceSample = true;
    }

    function onPointerUp(event: PointerEvent) {
      if (event.pointerType && event.pointerType !== "mouse") return;
      setPressed(false);
      if (shown) forceSample = true;
    }

    function onLeave() {
      inside = false;
      deactivate();
    }

    function onScroll() {
      if (shown) forceSample = true;
    }

    function onResize() {
      if (shown) forceSample = true;
    }

    function onSuspend() {
      suspended = true;
      deactivate();
    }

    function onResume() {
      suspended = false;
      if (!inside || x < 0 || y < 0) return;
      forceSample = true;
      startFrames();
    }

    const themeObserver = new MutationObserver(() => {
      if (shown) forceSample = true;
    });

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", onPointerUp, { passive: true });
    window.addEventListener("blur", onLeave);
    window.addEventListener("resize", onResize);
    window.addEventListener(SUSPEND_EVENT, onSuspend);
    window.addEventListener(RESUME_EVENT, onResume);
    document.documentElement.addEventListener("mouseleave", onLeave);
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) onLeave();
    });
    themeObserver.observe(html, { attributes: true, attributeFilter: ["class", "style"] });

    return () => {
      deactivate();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("blur", onLeave);
      window.removeEventListener("resize", onResize);
      window.removeEventListener(SUSPEND_EVENT, onSuspend);
      window.removeEventListener(RESUME_EVENT, onResume);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("scroll", onScroll, true);
      themeObserver.disconnect();
      html.classList.remove(CUSTOM_CURSOR_CLASS);
    };
  }, []);

  return (
    <div ref={rootRef} aria-hidden="true" className="custom-cursor" data-hover="false" data-pressed="false">
      <svg ref={arrowRef} className="custom-cursor-arrow" viewBox="0 0 24 28" focusable="false">
        <path
          fillRule="evenodd"
          d="M1.8 1.8 L1.8 23 L7 18.1 L10.5 25.8 L14.1 24.2 L10.7 16.5 L17.8 16.5 Z M4.4 8.4 h3.2 v3.2 h-3.2 z"
        />
        <rect className="custom-cursor-seat" x="4.4" y="8.4" width="3.2" height="3.2" />
      </svg>
    </div>
  );
}
