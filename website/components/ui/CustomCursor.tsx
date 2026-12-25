"use client";

import { useEffect, useRef } from "react";
import { onAnimationFrame } from "@/lib/motion-clock";

type CursorTone = "cream" | "brown";
type CursorShape = "arrow" | "pointer" | "text" | "crosshair";

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

type CursorTarget = HTMLElement | SVGElement;

type CaretDocument = Document & {
  caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node } | null;
  caretRangeFromPoint?: (x: number, y: number) => Range | null;
};

// Fixed Warp tokens (match --color-cream / --color-carbon in globals.css).
const CREAM = [247, 245, 240] as const;
const BROWN = [43, 38, 34] as const;

const CUSTOM_CURSOR_CLASS = "has-custom-cursor";
const SUSPEND_EVENT = "quorum:cursor-suspend";
const RESUME_EVENT = "quorum:cursor-resume";
const INTERACTIVE_FALLBACK = [
  "a[href]",
  "button",
  "summary",
  "select",
  "label",
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  "[data-cursor-hover]",
].join(", ");
const TEXT_ENTRY_SELECTOR = [
  "textarea",
  "input:not([type='button']):not([type='submit']):not([type='reset']):not([type='checkbox']):not([type='radio']):not([type='range']):not([type='color']):not([type='file']):not([type='image']):not([type='hidden'])",
  '[contenteditable=""]',
  '[contenteditable="true"]',
  '[role="textbox"]',
].join(", ");
const SHAPE_OVERRIDE_ATTR = "data-cursor";
const HAND_MASK_ID = "quorum-cursor-hand-mask";

// While moving, sample the surface at ~30 Hz (enough to feel immediate across
// section boundaries). While still, re-check occasionally for scrolling,
// hover transitions or late layout changes without doing work every frame.
const SAMPLE_INTERVAL_MS = 32;
const IDLE_SAMPLE_MS = 250;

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

function isCursorTarget(element: Element | null): element is CursorTarget {
  return element instanceof HTMLElement || element instanceof SVGElement;
}

/** Whether the caret can sit on a non-empty, selectable text node here. */
function isOverSelectableText(top: Element, px: number, py: number): boolean {
  const candidates: Node[] = [];
  const doc = document as CaretDocument;
  if (typeof doc.caretPositionFromPoint === "function") {
    const position = doc.caretPositionFromPoint(px, py);
    if (position?.offsetNode) candidates.push(position.offsetNode);
  }
  if (typeof doc.caretRangeFromPoint === "function") {
    const range = doc.caretRangeFromPoint(px, py);
    if (range?.startContainer) candidates.push(range.startContainer);
  }
  for (const node of candidates) {
    if (node.nodeType !== Node.TEXT_NODE) continue;
    if (!(node.textContent ?? "").trim()) continue;
    const parent = node.parentElement;
    if (!parent) continue;
    if (getComputedStyle(parent).userSelect === "none") continue;
    // caret*FromPoint falls back to the nearest caret anywhere in the document,
    // so require the point to lie inside the text node's own rendered line
    // boxes (and on the element stack under the pointer). Otherwise blank
    // background areas would falsely show the I-beam.
    if (top !== parent && !top.contains(parent) && !parent.contains(top)) continue;
    const textRange = document.createRange();
    textRange.selectNodeContents(node);
    for (const rect of textRange.getClientRects()) {
      if (rect.width <= 0 && rect.height <= 0) continue;
      if (
        px >= rect.left - 0.5 &&
        px <= rect.right + 0.5 &&
        py >= rect.top - 0.5 &&
        py <= rect.bottom + 0.5
      ) {
        return true;
      }
    }
  }
  return false;
}

function resolveShape(top: Element | null, px: number, py: number): CursorShape {
  if (!top) return "arrow";

  const override = top.closest(`[${SHAPE_OVERRIDE_ATTR}]`);
  const overrideValue = override?.getAttribute(SHAPE_OVERRIDE_ATTR);
  if (
    overrideValue === "arrow" ||
    overrideValue === "pointer" ||
    overrideValue === "text" ||
    overrideValue === "crosshair"
  ) {
    return overrideValue;
  }

  const cursor = getComputedStyle(top).cursor;
  if (cursor === "pointer") return "pointer";
  if (cursor === "crosshair") return "crosshair";
  if (cursor === "text" || cursor === "vertical-text") return "text";

  // An explicit `default` (e.g. a non-clickable pill row) stays an arrow.
  // `auto` is the browser's hit-tested state: interactive semantics win,
  // then selectable text, otherwise the arrow.
  if (cursor === "auto") {
    if (top.closest(TEXT_ENTRY_SELECTOR)) return "text";
    if (top.closest(INTERACTIVE_FALLBACK)) return "pointer";
    if (isOverSelectableText(top, px, py)) return "text";
  }
  return "arrow";
}

export default function CustomCursor() {
  const rootRef = useRef<HTMLDivElement>(null);
  const shapeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const wrapper = shapeRef.current;
    if (!root || !wrapper) return;
    const rootEl: HTMLDivElement = root;
    const shapeEl: HTMLDivElement = wrapper;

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

    // Native cursor hiding is applied inline to the exact element under the
    // pointer, so author `cursor` declarations stay readable via
    // getComputedStyle and can drive the shape (pointer/text/crosshair).
    let hiddenTarget: CursorTarget | null = null;
    let hiddenCursorValue = "";
    let hiddenCursorPriority = "";

    function restoreNativeCursor() {
      if (!hiddenTarget) return;
      if (hiddenCursorValue) {
        hiddenTarget.style.setProperty("cursor", hiddenCursorValue, hiddenCursorPriority);
      } else {
        hiddenTarget.style.removeProperty("cursor");
      }
      hiddenTarget = null;
      hiddenCursorValue = "";
      hiddenCursorPriority = "";
    }

    function hideNativeAt(px: number, py: number) {
      const top = document.elementsFromPoint(px, py)[0] ?? null;
      if (!isCursorTarget(top)) {
        restoreNativeCursor();
        return;
      }
      if (hiddenTarget === top) return;
      restoreNativeCursor();
      hiddenTarget = top;
      hiddenCursorValue = top.style.getPropertyValue("cursor");
      hiddenCursorPriority = top.style.getPropertyPriority("cursor");
      top.style.setProperty("cursor", "none", "important");
    }

    function readSurface(px: number, py: number): { tone: CursorTone; shape: CursorShape } {
      // Put any inline `cursor: none` back first so computed cursor values
      // reflect the real stylesheet (pointer/text/crosshair/default/auto).
      restoreNativeCursor();

      const stack = document.elementsFromPoint(px, py);
      const top = stack[0] ?? null;
      const shape = resolveShape(top, px, py);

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

      return { tone: pickTone({ r, g, b, a: 1 }), shape };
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
    let shape: CursorShape | null = null;
    let pointerMoved = false;
    let forceSample = true;
    let lastSample = Number.NEGATIVE_INFINITY;
    let stopFrames: (() => void) | null = null;

    function applyMovement() {
      if (x === renderedX && y === renderedY) return;
      renderedX = x;
      renderedY = y;
      shapeEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }

    function setTone(next: CursorTone) {
      if (tone === next) return;
      tone = next;
      rootEl.dataset.color = next;
    }

    function setShape(next: CursorShape) {
      if (shape === next) return;
      shape = next;
      rootEl.dataset.shape = next;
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
      setShape(surface.shape);
      setHover(surface.shape === "pointer");
      hideNativeAt(x, y);
      lastSample = now;
    }

    function tick(now: number) {
      if (!shown) {
        // First frame after activation: measure before revealing so the cursor
        // never flashes the wrong polarity/shape on the first element.
        sample(now);
        applyMovement();
        rootEl.dataset.pressed = pressed ? "true" : "false";
        html.classList.add(CUSTOM_CURSOR_CLASS);
        shown = true;
        pointerMoved = false;
        forceSample = false;
        return;
      }

      applyMovement();
      // Keep the native cursor hidden if scrolling, animation or a layout
      // shift moved a different element under a still pointer.
      hideNativeAt(x, y);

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
      restoreNativeCursor();
      if (!shown) return;
      shown = false;
      pointerMoved = false;
      setHover(false);
      setPressed(false);
      html.classList.remove(CUSTOM_CURSOR_CLASS);
    }

    function onPointerMove(event: PointerEvent) {
      // Touch and pen keep the native interaction; only a mouse gets the
      // custom shapes. Deactivating restores the native cursor.
      if (event.pointerType && event.pointerType !== "mouse") {
        inside = false;
        deactivate();
        return;
      }
      inside = true;
      x = event.clientX;
      y = event.clientY;
      pointerMoved = true;
      // Hide the native cursor on the new element immediately; sampling (and
      // shape resolution) follows on the shared frame clock.
      hideNativeAt(x, y);
      if (!shown && !suspended) {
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
      x = event.clientX;
      y = event.clientY;
      if (!shown) return;
      setPressed(true);
      forceSample = true;
    }

    function onPointerUp(event: PointerEvent) {
      if (event.pointerType && event.pointerType !== "mouse") return;
      x = event.clientX;
      y = event.clientY;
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
    <div
      ref={rootRef}
      aria-hidden="true"
      className="custom-cursor"
      data-hover="false"
      data-pressed="false"
      data-shape="arrow"
    >
      <div ref={shapeRef} className="custom-cursor-shape">
        {/* Arrow: 24x28, tip at (1.8, 1.8) in glyph space. Solid silhouette. */}
        <svg className="custom-cursor-glyph custom-cursor-arrow" viewBox="0 0 24 28" focusable="false">
          <path d="M1.8 1.8 L1.8 23 L7 18.1 L10.5 25.8 L14.1 24.2 L10.7 16.5 L17.8 16.5 Z" />
        </svg>

        {/* Pointing hand: 24x28, index fingertip at (7.65, 2.2). The four
            rounded finger tiles, palm slab and thumb are unioned in a mask;
            the grooves between fingers are cut out. Solid centre. */}
        <svg className="custom-cursor-glyph custom-cursor-pointer" viewBox="0 0 24 28" focusable="false">
          <defs>
            <mask
              id={HAND_MASK_ID}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="24"
              height="28"
            >
              <rect width="24" height="28" fill="#000" />
              <g fill="#fff" stroke="none">
                <rect x="5.9" y="2.2" width="3.5" height="14" rx="1.75" />
                <rect x="9.8" y="5.4" width="3.5" height="9" rx="1.75" />
                <rect x="13.7" y="7.1" width="3.3" height="8" rx="1.6" />
                <rect x="17.4" y="9.4" width="2.7" height="8" rx="1.35" />
                <rect x="6.6" y="10.6" width="12.6" height="13.4" rx="4.5" />
                <line
                  x1="7.7"
                  y1="17.6"
                  x2="3.6"
                  y2="13.2"
                  stroke="#fff"
                  strokeWidth="4.8"
                  strokeLinecap="round"
                />
              </g>
              <g stroke="#000" strokeWidth="0.95" strokeLinecap="round">
                <line x1="9.6" y1="7.4" x2="9.6" y2="11.8" />
                <line x1="13.5" y1="9.2" x2="13.5" y2="12.8" />
                <line x1="17.2" y1="11.4" x2="17.2" y2="14.4" />
              </g>
            </mask>
          </defs>
          <rect width="24" height="28" fill="currentColor" mask={`url(#${HAND_MASK_ID})`} />
        </svg>

        {/* I-beam: 16x28, center at (8, 14), square caps to echo the seat. */}
        <svg className="custom-cursor-glyph custom-cursor-text" viewBox="0 0 16 28" focusable="false">
          <path d="M4.4 3.4 H11.6 M8 3.4 V24.6 M4.4 24.6 H11.6" />
        </svg>

        {/* Crosshair: 24x28, center at (12, 14), rounded arms crossing a
            solid square hub. */}
        <svg className="custom-cursor-glyph custom-cursor-crosshair" viewBox="0 0 24 28" focusable="false">
          <path d="M12 3.2 V24.8 M3.2 14 H20.8" />
          <rect className="custom-cursor-seat" x="10.4" y="12.4" width="3.2" height="3.2" rx="0.4" />
        </svg>
      </div>
    </div>
  );
}
