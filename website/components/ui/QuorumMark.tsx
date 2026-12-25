"use client";

import { useEffect, useRef } from "react";
import { onAnimationFrame } from "@/lib/motion-clock";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

/* Five-seat Quorum mark. The timeline and colours mirror the animated banner
   source in brand/quorum-banner.html: each filled seat brightens in
   turn as the review pipeline advances, then all five seats settle at quorum
   before the loop eases back to the start. */
const DURATION = 5; // seconds
const STAGES = 5;
const T0 = 0.25;
const STAGE_DUR = 0.72;
const COMPLETE = T0 + STAGE_DUR * STAGES; // 3.85s
const RESET_START = 4.62;
const RESET_END = 5;
const STATIC_HOLD = 4.2; // quorum reached: the reduced-motion frame
const SEAT_COORDS = [10, 21, 32] as const;
const SEAT_WINDOWS: ReadonlyArray<readonly [number, number]> = [
  [0.0, 1.7],
  [1.5, 3.6],
  [3.4, 5.0],
];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
const easeInOut = (x: number) => {
  x = clamp01(x);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: string, b: string, t: number) => {
  const k = clamp01(t);
  const A = rgb(a);
  const B = rgb(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * k)}, ${Math.round(
    A[1] + (B[1] - A[1]) * k
  )}, ${Math.round(A[2] + (B[2] - A[2]) * k)})`;
};

function progressAt(t: number) {
  if (t < T0) return 0;
  if (t < COMPLETE) return (t - T0) / STAGE_DUR;
  if (t < RESET_START) return STAGES;
  const r = clamp01((t - RESET_START) / (RESET_END - RESET_START));
  return STAGES * (1 - easeInOut(r));
}

interface SeatFrame {
  fill: string;
  opacity: number;
}

interface MarkFrame {
  tileFill: string;
  tileStroke: string;
  seats: SeatFrame[];
  outlineStroke: string;
  outlineOpacity: number;
}

function markFrameAt(t: number): MarkFrame {
  const p = progressAt(t);
  // Quorum reached: ramps during the tail of Verify, holds, then fades with the reset.
  const q = smooth(clamp01((p - 4.55) / 0.45));

  const seats = SEAT_WINDOWS.map(([a, b], i) => {
    const glow =
      smooth(clamp01((p - a + 0.35) / 0.7)) * smooth(clamp01((b - p + 0.35) / 0.7));
    const power = Math.max(glow, q);
    return {
      fill: mix(i === 1 ? "#dad2c1" : "#c9c0ad", "#ffffff", power),
      opacity: 0.72 + 0.28 * power,
    };
  });

  return {
    tileFill: mix("#302b27", "#39332e", q),
    tileStroke: mix("#514942", "#8f877d", q),
    seats,
    outlineStroke: mix("#c9c0ad", "#f7f5f0", q),
    outlineOpacity: 0.45 + 0.5 * q,
  };
}

const INITIAL_FRAME = markFrameAt(0);
const STATIC_FRAME = markFrameAt(STATIC_HOLD);

/* One shared 5s clock so every mark on the page (header, footer, 404) glows in
   sync and rides the single display-synced frame loop in lib/motion-clock. */
type FrameListener = (frame: MarkFrame) => void;
const listeners = new Set<FrameListener>();
let stopClock: (() => void) | null = null;
let epoch = 0;

function subscribeMarkFrames(listener: FrameListener) {
  if (listeners.size === 0) {
    epoch = performance.now();
    stopClock = onAnimationFrame((now) => {
      const t = ((now - epoch) / 1000) % DURATION;
      const frame = markFrameAt(t);
      listeners.forEach((current) => current(frame));
    });
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && stopClock) {
      stopClock();
      stopClock = null;
    }
  };
}

export default function QuorumMark({ className }: { className?: string }) {
  const reduced = usePrefersReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const tile = svg.querySelector<SVGRectElement>("[data-tile]");
    const seats = Array.from(svg.querySelectorAll<SVGRectElement>("[data-seat]"));
    const outlines = Array.from(svg.querySelectorAll<SVGRectElement>("[data-outline]"));
    if (!tile || seats.length !== SEAT_COORDS.length || outlines.length !== 2) return;

    const paint = (frame: MarkFrame) => {
      tile.setAttribute("fill", frame.tileFill);
      tile.setAttribute("stroke", frame.tileStroke);
      seats.forEach((seat, i) => {
        const next = frame.seats[i];
        if (!next) return;
        seat.setAttribute("fill", next.fill);
        seat.setAttribute("opacity", next.opacity.toFixed(3));
      });
      outlines.forEach((outline) => {
        outline.setAttribute("stroke", frame.outlineStroke);
        outline.setAttribute("stroke-opacity", frame.outlineOpacity.toFixed(3));
      });
    };

    if (reduced) {
      paint(STATIC_FRAME);
      return;
    }

    paint(INITIAL_FRAME);
    return subscribeMarkFrames(paint);
  }, [reduced]);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      className={cn("block", className)}
    >
      <rect
        data-tile
        x="0.5"
        y="0.5"
        width="47"
        height="47"
        rx="5.5"
        fill={INITIAL_FRAME.tileFill}
        stroke={INITIAL_FRAME.tileStroke}
      />
      <g transform="translate(24 24) scale(1.08) translate(-24 -24)">
        {SEAT_COORDS.map((pos, i) => (
          <rect
            key={pos}
            data-seat={i}
            x={pos}
            y={pos}
            width="6"
            height="6"
            rx="1"
            fill={INITIAL_FRAME.seats[i]?.fill}
            opacity={INITIAL_FRAME.seats[i]?.opacity}
          />
        ))}
        <rect
          data-outline
          x="32.5"
          y="10.5"
          width="5"
          height="5"
          rx="0.75"
          fill="none"
          stroke={INITIAL_FRAME.outlineStroke}
          strokeOpacity={INITIAL_FRAME.outlineOpacity}
        />
        <rect
          data-outline
          x="10.5"
          y="32.5"
          width="5"
          height="5"
          rx="0.75"
          fill="none"
          stroke={INITIAL_FRAME.outlineStroke}
          strokeOpacity={INITIAL_FRAME.outlineOpacity}
        />
      </g>
    </svg>
  );
}
