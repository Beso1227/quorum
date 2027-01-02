"use client";

import { useRef, useState } from "react";
import { motion, useInView } from "motion/react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { PILLARS, SEPARATE_VERDICTS } from "@/lib/content";
import { cn } from "@/lib/utils";
import { SplitHeading, SpotlightText } from "./ui/AnimatedText";
import SectionLabel from "./ui/SectionLabel";

const CX = 210;
const CY = 206;
const R = 122;
const N = PILLARS.length;
const EASE = [0.16, 1, 0.3, 1] as const;

function point(index: number, radius: number): [number, number] {
  const angle = ((-90 + index * (360 / N)) * Math.PI) / 180;
  return [CX + radius * Math.cos(angle), CY + radius * Math.sin(angle)];
}

function polygon(values: number[]) {
  return values.map((radius, index) => point(index, radius).join(",")).join(" ");
}

const RINGS = [0.25, 0.5, 0.75, 1].map((fraction) => polygon(PILLARS.map(() => R * fraction)));
const AXES = PILLARS.map((_, index) => point(index, R));
const DATA = polygon(PILLARS.map((pillar) => (pillar.example / 10) * R));
/* Labels sit in fixed edge columns so longer names never hug the chart edges
   and keep a readable size when the SVG scales down on phones. */
const LABELS = PILLARS.map((pillar, index) => {
  const [, y] = point(index, R + 23);
  const side =
    index === 0 || index === 3 ? "center" : index === 1 || index === 2 ? "right" : "left";
  return {
    x: side === "left" ? 6 : side === "right" ? 414 : CX,
    y,
    anchor: (side === "left" ? "start" : side === "right" ? "end" : "middle") as
      | "start"
      | "middle"
      | "end",
    text: pillar.short,
    lines: pillar.short.split(" "),
  };
});

export default function Pillars() {
  const [hovered, setHovered] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const inView = useInView(listRef, { once: true, margin: "-80px" });
  const chartInView = useInView(chartRef, { once: true, margin: "-80px" });
  const reduced = usePrefersReducedMotion();

  return (
    <section id="scoring" className="relative isolate overflow-hidden">
      <div className="wrap relative z-10 flex flex-col justify-center py-20 lg:min-h-svh lg:py-24">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="max-w-2xl">
            <SectionLabel>Honest scoring · six pillars</SectionLabel>
            <SplitHeading
              as="h2"
              lines={["Scored honestly.", [{ text: "Zero to ten.", accent: true }]]}
              className="mt-4 text-[clamp(2rem,3.8vw,3rem)] font-normal leading-[1.1] tracking-[-0.025em]"
            />
          </div>
          <SpotlightText
            text="Each applicable pillar is scored independently with citations. The overall score is the mean of applicable pillars only — excluded areas are never scored as zero."
            className="max-w-[44ch] text-[18px] leading-[28px]"
          />
        </div>

        <div className="mt-12 grid items-center gap-10 lg:grid-cols-[0.92fr_1.08fr] lg:gap-14">
          {/* radar */}
          <div
            ref={chartRef}
            data-cursor="crosshair"
            className="relative mx-auto w-full max-w-[440px] rounded-[6px] border border-line bg-paper-2/50 p-5 sm:p-6"
          >
            <svg
              viewBox="0 0 420 412"
              role="img"
              aria-label="Radar chart of illustrative example scores across six engineering pillars"
              className="relative w-full overflow-visible"
            >
              {RINGS.map((points, index) => (
                <polygon
                  key={index}
                  points={points}
                  fill={index === RINGS.length - 1 ? "var(--color-ink)" : "none"}
                  fillOpacity={index === RINGS.length - 1 ? 0.03 : undefined}
                  stroke="var(--color-ink)"
                  strokeOpacity="0.14"
                  strokeWidth="1"
                />
              ))}
              {AXES.map(([x, y], index) => (
                <line
                  key={index}
                  x1={CX}
                  y1={CY}
                  x2={x}
                  y2={y}
                  stroke="var(--color-ink)"
                  strokeOpacity="0.12"
                  strokeWidth="1"
                />
              ))}

              <motion.polygon
                points={DATA}
                fill="var(--color-ink)"
                fillOpacity="0.08"
                stroke="var(--color-ink)"
                strokeOpacity="0.85"
                strokeWidth="1.6"
                strokeLinejoin="round"
                style={{ transformOrigin: `${CX}px ${CY}px` }}
                initial={reduced ? false : { opacity: 0, scale: 0.55 }}
                animate={chartInView ? { opacity: 1, scale: 1 } : undefined}
                transition={{ duration: 1, ease: EASE, delay: 0.1 }}
              />

              {PILLARS.map((pillar, index) => {
                const [x, y] = point(index, (pillar.example / 10) * R);
                const isActive = hovered === index;
                return (
                  <g key={pillar.id}>
                    {isActive && (
                      <circle cx={x} cy={y} r={12} fill="var(--color-ink)" fillOpacity={0.1} />
                    )}
                    <motion.circle
                      cx={x}
                      cy={y}
                      fill="var(--color-ink)"
                      stroke="var(--color-paper-2)"
                      strokeWidth="2"
                      initial={reduced ? false : { r: 0 }}
                      animate={chartInView ? { r: isActive ? 6 : 3.5 } : undefined}
                      transition={{ duration: 0.3, ease: "easeOut" }}
                    />
                  </g>
                );
              })}

              {LABELS.map((label, index) => (
                <text
                  key={label.text}
                  x={label.x}
                  y={label.y}
                  textAnchor={label.anchor}
                  dominantBaseline="middle"
                  className={cn(
                    "font-mono text-[15px] uppercase tracking-[0.05em] transition-colors duration-200 sm:text-[12px]",
                    hovered === index ? "fill-ink" : "fill-mute"
                  )}
                >
                  {label.lines.map((line, lineIndex) => (
                    <tspan
                      key={`${line}-${lineIndex}`}
                      x={label.x}
                      dy={
                        label.lines.length === 1
                          ? undefined
                          : lineIndex === 0
                            ? "-0.55em"
                            : "1.1em"
                      }
                    >
                      {line}
                    </tspan>
                  ))}
                </text>
              ))}

              {/* center mark */}
              <circle cx={CX} cy={CY} r="2" fill="var(--color-ink)" />
            </svg>
            <p className="mt-4 text-center font-mono text-[11px] uppercase leading-4 tracking-[0.16em] text-mute">
              Example scores · illustrative only
            </p>
          </div>

          {/* pillar rows */}
          <div ref={listRef} className="flex flex-col border-t border-line">
            {PILLARS.map((pillar, index) => {
              const isActive = hovered === index;
              return (
                <button
                  key={pillar.id}
                  type="button"
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(index)}
                  onBlur={() => setHovered(null)}
                  aria-label={`${pillar.name}: illustrative example band ${pillar.band} out of 10 (${pillar.bandLabel})`}
                  className={cn(
                    "group w-full cursor-default rounded-[3px] border-b border-line px-3 py-4 text-left transition-colors duration-200 sm:px-4",
                    isActive ? "bg-paper-2/80" : "bg-transparent"
                  )}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="flex items-baseline gap-2.5 text-[16px] font-medium leading-6 tracking-[-0.005em] text-ink">
                      <span className="font-mono text-[11px] font-normal leading-4 text-mute" aria-hidden="true">
                        0{index + 1}
                      </span>
                      {pillar.name}
                    </span>
                    <span className="shrink-0 font-mono text-[15px] font-medium leading-5 tabular-nums text-ink">
                      {pillar.band}
                      <span className="text-[11px] font-normal text-mute"> / 10 · {pillar.bandLabel}</span>
                    </span>
                  </div>
                  <span className="mt-3 block h-[3px] overflow-hidden rounded-[1px] bg-ink/10">
                    <motion.span
                      className="block h-full origin-left rounded-[1px] bg-ink"
                      style={{ width: `${pillar.example * 10}%` }}
                      initial={reduced ? false : { scaleX: 0 }}
                      animate={inView ? { scaleX: 1 } : undefined}
                      transition={{ duration: 1.1, ease: EASE, delay: 0.12 + index * 0.07 }}
                    />
                  </span>
                  <span
                    className={cn(
                      "mt-2.5 block text-[14px] leading-5 transition-colors duration-200",
                      isActive ? "text-body" : "text-mute"
                    )}
                  >
                    {pillar.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-line pt-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 font-mono text-[11px] uppercase leading-4 tracking-[0.16em] text-mute">
              Also reported separately
            </span>
            {SEPARATE_VERDICTS.map((verdict) => (
              <span
                key={verdict}
                className="rounded-[2px] border border-line px-2.5 py-1 font-mono text-[11px] uppercase leading-4 tracking-[0.08em] text-body transition-colors duration-200 hover:border-ink/30 hover:text-ink"
              >
                {verdict}
              </span>
            ))}
          </div>
          <p className="shrink-0 font-mono text-[11px] leading-4 text-mute">
            Illustrative example — real reports cite evidence.
          </p>
        </div>
      </div>
    </section>
  );
}
