"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  motion,
  useInView,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
  type Variants,
} from "motion/react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { ArrowUpRight, Check, ChevronDown, Lock, Unlock } from "lucide-react";
import { STAGES, type Stage, type StageId } from "@/lib/content";
import { cn } from "@/lib/utils";
import { SplitHeading, SpotlightText } from "./ui/AnimatedText";
import SectionLabel from "./ui/SectionLabel";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Must match the `pinned` custom variant in app/globals.css. */
const PINNED_QUERY =
  "(min-width: 1024px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)";
const LAST_NUM = STAGES[STAGES.length - 1].num;
const INTRO =
  "Nothing runs until you say so. Loading the skill starts no audit, installs nothing and edits nothing.";
const PINNED_INTRO = `${INTRO} Just scroll — each stage moves on its own.`;

/* ------------------------------------------------------------------ */
/* Shared reveal choreography                                          */
/* ------------------------------------------------------------------ */

const listVariants: Variants = {
  hidden: { transition: { staggerChildren: 0.01, staggerDirection: -1 } },
  show: { transition: { staggerChildren: 0.028 } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 8, transition: { duration: 0.14, ease: "easeIn" } },
  show: { opacity: 1, y: 0, transition: { duration: 0.34, ease: EASE } },
};

interface MockProps {
  active: boolean;
  reduced: boolean;
}

function revealProps(active: boolean, reduced: boolean) {
  if (reduced) return { initial: false as const };
  return {
    initial: "hidden" as const,
    animate: active ? ("show" as const) : ("hidden" as const),
    variants: listVariants,
  };
}

/* ------------------------------------------------------------------ */
/* Sample stage visuals                                                */
/* ------------------------------------------------------------------ */

const CATEGORIES = [
  "Product & Business",
  "UI & UX",
  "Engineering",
  "Platforms",
  "Infrastructure",
  "SEO & Growth",
  "Maintenance & Updates",
  "Other",
];
const SELECTED_CATEGORIES = new Set(["Engineering", "Platforms", "Maintenance & Updates"]);

const MOCK_LABEL = "pipe-mono font-mono uppercase tracking-[0.18em] text-cream-3";
const MOCK_MUTED = "pipe-mono font-mono text-cream-3";
const MOCK_CARD =
  "rounded-[4px] border border-hairline bg-carbon/60 px-3.5 py-3 pinned:px-3 pinned:py-[var(--pipe-row)]";
const MOCK_STACK =
  "mt-3 space-y-2 pinned:mt-[var(--pipe-gap)] pinned:space-y-[var(--pipe-gap)]";
const MOCK_FOOT =
  "pipe-mono mt-3.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-cream/60 pinned:mt-[var(--pipe-gap)]";
const MOCK_NOTE =
  "pipe-mono mt-3.5 font-mono leading-relaxed text-cream/60 pinned:mt-[var(--pipe-gap)]";

/** Sample-window caption row: stacks at phone widths, inline from sm up. */
function MockHeader({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3 sm:gap-y-1">
      <span className={cn(MOCK_LABEL, "whitespace-nowrap")}>{label}</span>
      {children}
    </div>
  );
}

function ScopeMock({ active, reduced }: MockProps) {
  return (
    <div>
      <MockHeader label="Scope selector · sample">
        <span className="pipe-mono shrink-0 whitespace-nowrap rounded-[3px] border border-cream/20 bg-cream/[0.06] px-2 py-0.5 font-mono text-cream-2">
          3 of 8 selected
        </span>
      </MockHeader>
      <div
        className={cn(
          MOCK_CARD,
          "mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 pinned:mt-[var(--pipe-gap)]"
        )}
      >
        <span className="pipe-body font-medium">Full Project Audit</span>
        <span className="pipe-mono font-mono uppercase tracking-[0.12em] text-cream/60">
          one option, never the default
        </span>
      </div>
      <motion.div
        {...revealProps(active, reduced)}
        className="mt-2.5 grid gap-2 pinned:mt-[var(--pipe-gap)] pinned:gap-[var(--pipe-gap)] sm:grid-cols-2"
      >
        {CATEGORIES.map((category) => {
          const selected = SELECTED_CATEGORIES.has(category);
          return (
            <motion.div
              key={category}
              variants={reduced ? undefined : itemVariants}
              className={cn(
                MOCK_CARD,
                "pipe-body flex items-center justify-between gap-2 py-2 pinned:py-[var(--pipe-row)]",
                selected
                  ? "border-cream/35 bg-cream/[0.07] text-cream"
                  : "border-hairline bg-carbon/40 text-cream-3"
              )}
            >
              {category}
              {selected ? (
                <Check className="size-4 shrink-0 text-cream" aria-hidden="true" />
              ) : (
                <span className="size-3.5 shrink-0 rounded-[3px] border border-hairline" aria-hidden="true" />
              )}
            </motion.div>
          );
        })}
      </motion.div>
      <p className={MOCK_NOTE}>
        Scope Ledger → 3 categories requested · 5 excluded · excluded areas are never scored zero
      </p>
    </div>
  );
}

const FINDINGS = [
  {
    badge: "Verified",
    tone: "text-cream bg-cream/10 border-cream/25",
    id: "Q-F-014",
    text: "Unbounded query on export endpoint",
  },
  {
    badge: "Suspected",
    tone: "text-cream-2 bg-cream/[0.05] border-cream/20",
    id: "Q-F-021",
    text: "Retry storm on webhook timeout",
  },
  {
    badge: "Outdated",
    tone: "text-cream-3 bg-transparent border-hairline",
    id: "Q-U-003",
    text: "Runtime two majors behind current LTS",
  },
];

function AuditMock({ active, reduced }: MockProps) {
  return (
    <div>
      <MockHeader label="Findings · sample">
        <span className={MOCK_MUTED}>Cited with files &amp; output</span>
      </MockHeader>
      <motion.div {...revealProps(active, reduced)} className={MOCK_STACK}>
        {FINDINGS.map((finding) => (
          <motion.div
            key={finding.id}
            variants={reduced ? undefined : itemVariants}
            className={cn(MOCK_CARD, "flex flex-wrap items-center gap-x-3 gap-y-1.5")}
          >
            <span
              className={cn(
                "pipe-mono shrink-0 rounded-[3px] border px-2 py-0.5 font-mono font-medium uppercase tracking-[0.12em]",
                finding.tone
              )}
            >
              {finding.badge}
            </span>
            <span className="pipe-mono font-mono text-cream-3">{finding.id}</span>
            <span className="pipe-body w-full text-cream/85 sm:w-auto sm:flex-1">{finding.text}</span>
          </motion.div>
        ))}
      </motion.div>
      <div className={MOCK_FOOT}>
        <span>Read-only</span>
        <span>0 files changed</span>
        <span>12-section report</span>
      </div>
    </div>
  );
}

const TASKS = [
  {
    id: "Q-T-001",
    title: "Add pagination to the export API",
    meta: "risk medium · deps none · tests + rollback",
  },
  {
    id: "Q-T-002",
    title: "Harden webhook retries with backoff",
    meta: "risk low · deps Q-T-001",
  },
  {
    id: "Q-U-003",
    title: "Upgrade runtime to current LTS",
    meta: "risk medium · compatibility checked",
  },
];

function PlanMock({ active, reduced }: MockProps) {
  return (
    <div>
      <MockHeader label="Task plan · sample">
        <span className={MOCK_MUTED}>awaiting approval</span>
      </MockHeader>
      <motion.div {...revealProps(active, reduced)} className={MOCK_STACK}>
        {TASKS.map((task) => (
          <motion.div
            key={task.id}
            variants={reduced ? undefined : itemVariants}
            className={MOCK_CARD}
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span className="pipe-mono font-mono text-cream-2">{task.id}</span>
              <span className="pipe-body font-medium text-cream/90">{task.title}</span>
            </div>
            <p className="pipe-mono mt-1 font-mono text-cream/60">{task.meta}</p>
          </motion.div>
        ))}
      </motion.div>
      <p className={MOCK_NOTE}>
        Objective · affected files · dependencies · risk · acceptance criteria · tests · rollback
      </p>
    </div>
  );
}

const BUILD_STEPS = [
  "Q-T-001 · Pagination shipped, real tests written",
  "Q-T-002 · Backoff implemented, self-review done",
  "Q-U-003 · Runtime upgraded, rollback notes kept",
];

function BuildMock({ active, reduced }: MockProps) {
  return (
    <div>
      <MockHeader label="Approved build · sample">
        <span className={MOCK_MUTED}>dependency order</span>
      </MockHeader>
      <motion.div {...revealProps(active, reduced)} className={MOCK_STACK}>
        {BUILD_STEPS.map((step) => (
          <motion.div
            key={step}
            variants={reduced ? undefined : itemVariants}
            className={cn(MOCK_CARD, "flex items-center gap-3")}
          >
            <span className="grid size-5 shrink-0 place-items-center rounded-[3px] bg-cream/10 text-cream">
              <Check className="size-3.5" aria-hidden="true" />
            </span>
            <span className="pipe-body text-cream/85">{step}</span>
          </motion.div>
        ))}
      </motion.div>
      <p className={cn(MOCK_NOTE, "flex items-start gap-2")}>
        <ArrowUpRight className="mt-0.5 size-3.5 shrink-0 text-cream-2" aria-hidden="true" />
        Deviation reported: Q-T-002 split into two commits. Approved tasks only — no unapproved
        pushes or deploys.
      </p>
    </div>
  );
}

// Illustrative bands on the canonical 0–10 scale; before/after are band
// midpoints used only for bar widths — no measured scores or deltas implied.
const VERIFY_ROWS = [
  { name: "Testing & CI/CD", before: 5.5, after: 7.5, beforeBand: "5–6", afterBand: "7–8" },
  { name: "Reliability & Error Handling", before: 5.5, after: 7.5, beforeBand: "5–6", afterBand: "7–8" },
  { name: "Performance & Developer Experience", before: 5.5, after: 7.5, beforeBand: "5–6", afterBand: "7–8" },
];

function VerifyMock({ active, reduced }: MockProps) {
  return (
    <div>
      <MockHeader label="Re-audit · sample">
        <span className="pipe-mono whitespace-nowrap rounded-[3px] border border-cream/20 bg-cream/[0.06] px-2 py-0.5 font-mono text-cream-2">
          Q-V-001 · Resolved
        </span>
      </MockHeader>
      <motion.div {...revealProps(active, reduced)} className={MOCK_STACK}>
        {VERIFY_ROWS.map((row, index) => {
          const delta = row.after - row.before;
          return (
            <motion.div
              key={row.name}
              variants={reduced ? undefined : itemVariants}
              className={MOCK_CARD}
            >
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <span className="pipe-body text-cream/85">{row.name}</span>
                <span className="pipe-mono flex shrink-0 items-center gap-1.5 font-mono">
                  <span className="text-cream/60 line-through decoration-cream/30">
                    {row.beforeBand} / 10
                  </span>
                  <span className="text-cream/60" aria-hidden="true">
                    →
                  </span>
                  <span className="font-medium text-cream">{row.afterBand} / 10</span>
                  <span className="text-cream-2">Strong</span>
                </span>
              </div>
              <div className="mt-2 flex h-1.5 gap-1 overflow-hidden rounded-[1px] bg-cream/10 pinned:mt-1.5 pinned:h-1">
                <motion.span
                  className="h-full rounded-[1px] bg-cream/30"
                  initial={reduced ? false : { width: 0 }}
                  animate={active || reduced ? { width: `${(row.before / 10) * 100}%` } : { width: 0 }}
                  transition={
                    reduced ? { duration: 0 } : { duration: 0.5, ease: EASE, delay: 0.05 + index * 0.06 }
                  }
                />
                <motion.span
                  className="h-full rounded-[1px] bg-cream"
                  initial={reduced ? false : { width: 0 }}
                  animate={active || reduced ? { width: `${(delta / 10) * 100}%` } : { width: 0 }}
                  transition={
                    reduced ? { duration: 0 } : { duration: 0.62, ease: EASE, delay: 0.12 + index * 0.06 }
                  }
                />
              </div>
            </motion.div>
          );
        })}
      </motion.div>
      <p className={MOCK_NOTE}>
        Baseline vs now, same criteria. Code changed is not proof a problem is fixed — the re-audit
        is.
      </p>
    </div>
  );
}

function StageMock({ id, active, reduced }: MockProps & { id: StageId }) {
  switch (id) {
    case "scope":
      return <ScopeMock active={active} reduced={reduced} />;
    case "audit":
      return <AuditMock active={active} reduced={reduced} />;
    case "plan":
      return <PlanMock active={active} reduced={reduced} />;
    case "build":
      return <BuildMock active={active} reduced={reduced} />;
    case "verify":
      return <VerifyMock active={active} reduced={reduced} />;
  }
}

/* ------------------------------------------------------------------ */
/* Stage content (shared by the pinned panel and the stacked timeline) */
/* ------------------------------------------------------------------ */

interface StageContentProps {
  stage: Stage;
  active: boolean;
  reduced: boolean;
  /** Play the heading entrance immediately (pinned panels are always mounted). */
  immediate?: boolean;
}

function StageContent({ stage, active, reduced, immediate = false }: StageContentProps) {
  return (
    <>
      <div className="flex items-baseline gap-3">
        <span className="pipe-mono font-mono text-cream-3">{stage.num}</span>
        <SplitHeading
          as="h3"
          mode="word"
          immediate={immediate}
          stagger={0.03}
          lines={[stage.title]}
          className="pipe-title font-medium leading-[1.14] tracking-[-0.02em]"
        />
      </div>

      <SpotlightText
        tone="dark"
        text={stage.summary}
        className="pipe-body mt-2.5 max-w-[58ch] leading-relaxed pinned:mt-[var(--pipe-gap)] pinned:leading-[1.5]"
      />
      <ul className="mt-3.5 space-y-1.5 pinned:mt-[var(--pipe-gap)] pinned:space-y-[calc(var(--pipe-gap)*0.8)]">
        {stage.points.map((point) => (
          <li
            key={point}
            className="pipe-body flex items-start gap-2.5 leading-snug text-cream/80"
          >
            <Check className="mt-[0.18em] size-[1.05em] shrink-0 text-cream" aria-hidden="true" />
            {point}
          </li>
        ))}
      </ul>

      <div className="mt-4 rounded-[6px] border border-hairline bg-carbon/70 p-4 pinned:mt-[var(--pipe-gap)] pinned:p-[var(--pipe-pad)]">
        <StageMock id={stage.id} active={active} reduced={reduced} />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Pinned, scroll-driven playground (desktop)                          */
/* ------------------------------------------------------------------ */

function ProgressSegment({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const scaleX = useTransform(progress, (value) => {
    const fill = value * STAGES.length - index;
    return fill < 0 ? 0 : fill > 1 ? 1 : fill;
  });

  return (
    <span className="relative h-[3px] flex-1 overflow-hidden rounded-[1px] bg-cream/10">
      <motion.span
        className="absolute inset-0 origin-left rounded-[1px] bg-cream/85"
        style={{ scaleX }}
      />
    </span>
  );
}

/** Connecting gate that fills in sync with the current stage's scroll dwell. */
function GateConnector({
  index,
  progress,
  state,
  label,
}: {
  index: number;
  progress: MotionValue<number>;
  state: "active" | "past" | "future";
  label: string;
}) {
  const scaleY = useTransform(progress, (value) => {
    const fill = value * STAGES.length - index;
    return fill < 0 ? 0 : fill > 1 ? 1 : fill;
  });

  return (
    <div
      className="flex h-[var(--pipe-gate)] items-center gap-2.5 pl-[clamp(22px,2vw,30px)]"
      aria-hidden="true"
    >
      <span className="relative h-full w-px overflow-hidden bg-cream/10">
        <motion.span
          className="absolute inset-0 origin-top bg-cream/55"
          style={{ scaleY }}
        />
      </span>
      <span
        className={cn(
          "pipe-mono font-mono uppercase tracking-[0.16em] transition-colors duration-300",
          state === "active"
            ? "text-cream-2"
            : state === "past"
              ? "text-cream-3"
              : "text-cream-3/60"
        )}
      >
        {label}
      </span>
    </div>
  );
}

function PinnedPlayground() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [seen, setSeen] = useState<number[]>([0]);
  const [bodyHeights, setBodyHeights] = useState<number[]>([]);
  const [chromeHeight, setChromeHeight] = useState(0);
  const activeIndexRef = useRef(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const chromeRef = useRef<HTMLDivElement>(null);
  const rawProgress = useMotionValue(0);
  const progress = useSpring(rawProgress, { stiffness: 240, damping: 34, mass: 0.55 });

  /* Measure every stage so the panel can hug the active one without jumping. */
  useEffect(() => {
    const nodes = stageRefs.current;
    const chrome = chromeRef.current;
    const measure = () => {
      const next = nodes.map((node) => (node ? Math.round(node.getBoundingClientRect().height) : 0));
      if (!next.some(Boolean)) return;
      setBodyHeights((prev) =>
        prev.length === next.length && prev.every((value, index) => value === next[index])
          ? prev
          : next
      );
      if (chrome) setChromeHeight(Math.round(chrome.getBoundingClientRect().height));
    };

    measure();
    const observer = new ResizeObserver(measure);
    nodes.forEach((node) => node && observer.observe(node));
    if (chrome) observer.observe(chrome);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let frame = 0;

    const update = () => {
      frame = 0;
      if (!window.matchMedia(PINNED_QUERY).matches) {
        rawProgress.set(0);
        return;
      }

      const rect = track.getBoundingClientRect();
      const sticky = track.firstElementChild as HTMLElement | null;
      const stickyHeight = sticky ? sticky.getBoundingClientRect().height : window.innerHeight - 68;
      const scrollable = Math.max(1, rect.height - stickyHeight);
      const value = Math.min(1, Math.max(0, (68 - rect.top) / scrollable));
      rawProgress.set(value);

      const total = STAGES.length;
      let next = activeIndexRef.current;
      // Hysteresis keeps the active row from flickering exactly on a boundary.
      while (next < total - 1 && value >= (next + 1) / total + 0.002) next += 1;
      while (next > 0 && value < next / total - 0.002) next -= 1;
      if (next !== activeIndexRef.current) {
        activeIndexRef.current = next;
        setActiveIndex(next);
        setSeen((prev) => (prev.includes(next) ? prev : [...prev, next]));
      }
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [rawProgress]);

  const active = STAGES[activeIndex];
  const activeHeight = bodyHeights[activeIndex];
  const tallest = bodyHeights.length ? Math.max(...bodyHeights) : 0;
  const panelHeight =
    activeHeight && chromeHeight ? activeHeight + chromeHeight + 2 : "auto";
  const rowHeight = tallest && chromeHeight ? tallest + chromeHeight + 2 : 0;

  return (
    <div ref={trackRef} className="pipe relative z-10 hidden pinned:block pinned:h-[420vh]">
      <div className="pinned:sticky pinned:top-[68px] pinned:h-[calc(100svh-68px)]">
        <div className="wrap flex h-full flex-col justify-center py-[clamp(0.3rem,1.25vh,1.1rem)]">
          {/* header */}
          <div className="flex items-end justify-between gap-8">
            <div className="min-w-0">
              <SectionLabel tone="dark">How it works · five stages, three approval gates</SectionLabel>
              <SplitHeading
                as="h2"
                lines={[
                  "Audit. Plan. Build.",
                  [{ text: "Then " }, { text: "prove it.", accent: true }],
                ]}
                className="pipe-h2 mt-[clamp(0.35rem,0.9vh,0.75rem)] font-medium leading-[1.06] tracking-[-0.025em]"
              />
            </div>
            <div className="w-[min(48%,26rem)] shrink-0 pb-[clamp(0.1rem,0.6vh,0.4rem)]">
              <SpotlightText
                tone="dark"
                text={PINNED_INTRO}
                className="pipe-body max-w-[42ch] leading-[1.5]"
              />
              <div className="mt-[clamp(0.4rem,1.1vh,0.8rem)] flex items-center gap-3">
                <span className="pipe-mono flex items-center gap-1.5 whitespace-nowrap font-mono uppercase tracking-[0.18em] text-cream-3">
                  <ChevronDown className="scroll-cue size-3.5 text-cream-3" aria-hidden="true" />
                  Scroll to advance
                </span>
                <div className="flex min-w-0 flex-1 items-center gap-1.5" aria-hidden="true">
                  {STAGES.map((stage, index) => (
                    <ProgressSegment key={stage.id} index={index} progress={progress} />
                  ))}
                </div>
                <span className="pipe-mono font-mono tabular-nums text-cream-3">
                  <span className="text-cream">{active.num}</span> / {LAST_NUM}
                </span>
              </div>
            </div>
          </div>

          {/* stepper + panel */}
          <div
            className="mt-[clamp(0.3rem,1.05vh,0.95rem)] grid grid-cols-[minmax(0,0.84fr)_minmax(0,1.16fr)] items-start gap-[clamp(1.25rem,2.6vw,2.5rem)]"
            style={{ minHeight: rowHeight || undefined }}
          >
            <motion.ol
              aria-label="Review pipeline stages"
              initial={false}
              animate={{ height: panelHeight }}
              transition={{ duration: 0.5, ease: EASE }}
              className="flex min-w-0 flex-col justify-center self-start"
            >
              {STAGES.map((stage, index) => {
                const selected = index === activeIndex;
                const isPast = index < activeIndex;
                const gateState = selected ? "active" : isPast ? "past" : "future";
                return (
                  <li key={stage.id}>
                    <div
                      aria-current={selected ? "step" : undefined}
                      className="relative rounded-[4px] px-[clamp(12px,1.3vw,18px)] py-[var(--pipe-row)]"
                    >
                      {selected && (
                        <motion.span
                          layoutId="pipeline-active-row"
                          aria-hidden="true"
                          className="absolute inset-0 rounded-[4px] border border-cream/25 bg-cream/[0.06]"
                          transition={{ type: "spring", stiffness: 420, damping: 40, mass: 0.7 }}
                        />
                      )}
                      <div className="relative z-10">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              "pipe-mono font-mono tabular-nums transition-colors duration-300",
                              selected
                                ? "text-cream"
                                : isPast
                                  ? "text-cream-2"
                                  : "text-cream-3/70"
                            )}
                          >
                            {stage.num}
                          </span>
                          <span
                            className={cn(
                              "pipe-tab font-medium tracking-[-0.015em] transition-colors duration-300",
                              selected
                                ? "text-cream"
                                : isPast
                                  ? "text-cream-2"
                                  : "text-cream-3"
                            )}
                          >
                            {stage.tab}
                          </span>
                          <span
                            className={cn(
                              "pipe-mono rounded-[3px] border px-2 py-0.5 font-mono font-medium uppercase tracking-[0.14em] transition-colors duration-300",
                              stage.readOnly
                                ? "border-hairline text-cream-3"
                                : "border-cream/25 bg-cream/[0.06] text-cream-2"
                            )}
                          >
                            {stage.readOnly ? "read-only" : "authorized"}
                          </span>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "ml-auto size-1.5 shrink-0 rounded-[1px] bg-cream transition-opacity duration-300",
                              selected ? "opacity-100" : "opacity-0"
                            )}
                          />
                        </div>
                        <p
                          className={cn(
                            "pipe-body mt-0.5 leading-snug transition-colors duration-300",
                            selected
                              ? "text-cream-3"
                              : isPast
                                ? "text-cream-3/85"
                                : "text-cream-3/65"
                          )}
                        >
                          {stage.title}
                        </p>
                      </div>
                    </div>

                    {index < STAGES.length - 1 && (
                      <GateConnector
                        index={index}
                        progress={progress}
                        state={gateState}
                        label={stage.gate}
                      />
                    )}
                  </li>
                );
              })}
            </motion.ol>

            <div className="relative min-w-0 self-start">
              <div
                role="region"
                aria-label={`Stage ${active.num}: ${active.tab}`}
                className="overflow-hidden rounded-[6px] border border-hairline bg-carbon-2"
              >
                {/* window chrome */}
                <div
                  ref={chromeRef}
                  className="flex items-center justify-between gap-3 border-b border-hairline px-[var(--pipe-pad)] py-[clamp(6px,1.1vh,10px)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex items-center gap-1.5" aria-hidden="true">
                      <span className="size-2.5 rounded-[1px] bg-cream/60" />
                      <span className="size-2.5 rounded-[1px] bg-cream/30" />
                      <span className="size-2.5 rounded-[1px] bg-cream/15" />
                    </span>
                    <div className="pipe-mono grid overflow-hidden font-mono uppercase tracking-[0.16em] text-cream-3">
                      {STAGES.map((stage, index) => (
                        <motion.span
                          key={stage.id}
                          aria-hidden={index !== activeIndex}
                          initial={false}
                          animate={{
                            opacity: index === activeIndex ? 1 : 0,
                            y:
                              index === activeIndex
                                ? 0
                                : index < activeIndex
                                  ? -6
                                  : 6,
                          }}
                          transition={
                            index === activeIndex
                              ? { duration: 0.3, ease: EASE, delay: 0.15 }
                              : { duration: 0.12, ease: "easeIn" }
                          }
                          className="col-start-1 row-start-1 whitespace-nowrap"
                        >
                          quorum · {stage.num} {stage.tab}
                        </motion.span>
                      ))}
                    </div>
                  </div>
                  <div className="grid shrink-0">
                    {STAGES.map((stage, index) => (
                      <motion.span
                        key={stage.id}
                        aria-hidden={index !== activeIndex}
                        initial={false}
                        animate={{
                          opacity: index === activeIndex ? 1 : 0,
                          scale: index === activeIndex ? 1 : 0.97,
                        }}
                        transition={
                          index === activeIndex
                            ? { duration: 0.3, ease: EASE, delay: 0.15 }
                            : { duration: 0.12, ease: "easeIn" }
                        }
                        className={cn(
                          "pipe-mono col-start-1 row-start-1 inline-flex items-center justify-self-end gap-1.5 whitespace-nowrap rounded-[3px] border px-2.5 py-1 font-mono uppercase tracking-[0.12em]",
                          stage.readOnly
                            ? "border-hairline text-cream-3"
                            : "border-cream/25 bg-cream/[0.06] text-cream-2"
                        )}
                      >
                        {stage.readOnly ? (
                          <Lock className="size-3" aria-hidden="true" />
                        ) : (
                          <Unlock className="size-3" aria-hidden="true" />
                        )}
                        {stage.readOnly ? "No changes" : "You approved this"}
                      </motion.span>
                    ))}
                  </div>
                </div>

                {/* the body hugs the active stage; height eases between stages */}
                <motion.div
                  initial={false}
                  animate={{ height: activeHeight ?? "auto" }}
                  transition={{ duration: 0.55, ease: EASE }}
                  className="relative overflow-hidden"
                >
                  <div className="grid">
                    {STAGES.map((stage, index) => {
                      const isActive = index === activeIndex;
                      return (
                        <motion.div
                          key={stage.id}
                          ref={(node) => {
                            stageRefs.current[index] = node;
                          }}
                          role="group"
                          aria-label={`${stage.num} ${stage.tab}`}
                          aria-hidden={!isActive}
                          inert={!isActive}
                          initial={false}
                          animate={{
                            opacity: isActive ? 1 : 0,
                            y: isActive ? 0 : index < activeIndex ? -10 : 10,
                          }}
                          transition={
                            isActive
                              ? { duration: 0.44, ease: EASE, delay: 0.07 }
                              : { duration: 0.17, ease: "easeIn" }
                          }
                          className={cn(
                            "col-start-1 row-start-1 self-start p-[var(--pipe-pad)]",
                            isActive ? "pointer-events-auto" : "pointer-events-none"
                          )}
                        >
                          <StageContent
                            stage={stage}
                            active={seen.includes(index)}
                            reduced={false}
                            immediate
                          />
                        </motion.div>
                      );
                    })}
                  </div>
                </motion.div>
              </div>
              <p className="sr-only" aria-live="polite">
                Stage {active.num} of {LAST_NUM}: {active.tab}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stacked timeline (mobile, tablet, short or reduced-motion desktop)  */
/* ------------------------------------------------------------------ */

function StackedStage({
  stage,
  isLast,
  reduced,
}: {
  stage: Stage;
  isLast: boolean;
  reduced: boolean;
}) {
  const ref = useRef<HTMLLIElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.15 });
  const shown = inView || reduced;

  return (
    <li ref={ref} className="relative">
      <motion.article
        initial={reduced ? false : { opacity: 0, y: 26 }}
        animate={shown ? { opacity: 1, y: 0 } : undefined}
        transition={{ duration: reduced ? 0 : 0.6, ease: EASE }}
        className="overflow-hidden rounded-[6px] border border-hairline bg-carbon-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-cream-3">{stage.num}</span>
            <span className="pipe-tab font-medium tracking-[-0.015em]">{stage.tab}</span>
            <span
              className={cn(
                "rounded-[3px] border px-2 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.14em]",
                stage.readOnly
                  ? "border-hairline text-cream-3"
                  : "border-cream/25 bg-cream/[0.06] text-cream-2"
              )}
            >
              {stage.readOnly ? "read-only" : "authorized"}
            </span>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[3px] border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em]",
              stage.readOnly
                ? "border-hairline text-cream-3"
                : "border-cream/25 bg-cream/[0.06] text-cream-2"
            )}
          >
            {stage.readOnly ? (
              <Lock className="size-3" aria-hidden="true" />
            ) : (
              <Unlock className="size-3" aria-hidden="true" />
            )}
            {stage.readOnly ? "No changes" : "You approved this"}
          </span>
        </div>
        <div className="p-4 sm:p-6">
          <StageContent stage={stage} active={shown} reduced={reduced} />
        </div>
      </motion.article>

      {!isLast && (
        <div className="flex items-center gap-3 py-3 pl-5 sm:pl-7" aria-hidden="true">
          <span className="h-6 w-px bg-hairline" />
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-cream-3">
            {stage.gate}
          </span>
        </div>
      )}
    </li>
  );
}

function StackedTimeline({ reduced }: { reduced: boolean }) {
  return (
    <div className="wrap py-20 sm:py-24 pinned:hidden">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <SectionLabel tone="dark">How it works · five stages, three approval gates</SectionLabel>
          <SplitHeading
            as="h2"
            lines={[
              "Audit. Plan. Build.",
              [{ text: "Then " }, { text: "prove it.", accent: true }],
            ]}
            className="mt-4 text-[clamp(2rem,4.8vw,3.2rem)] font-medium leading-[1.06] tracking-[-0.025em]"
          />
        </div>
        <div className="max-w-[42ch]">
          <SpotlightText
            tone="dark"
            text={INTRO}
            className="text-[15px] leading-relaxed"
          />
          <p className="mt-3 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-cream-3">
            <span className="size-1.5 rounded-[1px] bg-cream/70" aria-hidden="true" />
            Five stages · read top to bottom
          </p>
        </div>
      </div>

      <ol aria-label="Review pipeline stages" className="mt-10 flex flex-col sm:mt-12">
        {STAGES.map((stage, index) => (
          <StackedStage
            key={stage.id}
            stage={stage}
            isLast={index === STAGES.length - 1}
            reduced={reduced}
          />
        ))}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Section                                                             */
/* ------------------------------------------------------------------ */

export default function Pipeline() {
  const reduced = usePrefersReducedMotion();

  return (
    <section id="method" className="relative isolate border-y border-hairline bg-carbon text-cream">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute inset-0 bg-dots-light [mask-image:radial-gradient(ellipse_80%_70%_at_50%_30%,#000_20%,transparent_100%)]" />
      </div>

      <PinnedPlayground />
      {/* Remount once the motion preference resolves so nothing stays at its
          pre-animation opacity for reduced-motion visitors. */}
      <StackedTimeline key={reduced ? "reduced" : "animated"} reduced={reduced} />
    </section>
  );
}
