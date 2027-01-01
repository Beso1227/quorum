"use client";

import { useEffect, useRef, useState } from "react";
import { animate, useInView } from "motion/react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { STATS, type Stat } from "@/lib/content";

function Counter({ value, trigger }: { value: number; trigger: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const reduced = usePrefersReducedMotion();

  // The server renders the real value (so stats are correct before hydration
  // and with JavaScript off); the count-up animates the DOM text directly.
  useEffect(() => {
    const node = ref.current;
    if (!node || !inView || reduced) return;
    const controls = animate(0, value, {
      duration: trigger > 0 ? 0.9 : 1.4,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        node.textContent = Math.round(latest).toLocaleString("en-US");
      },
    });
    return () => {
      controls.stop();
      node.textContent = value.toLocaleString("en-US");
    };
  }, [inView, reduced, trigger, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {value.toLocaleString("en-US")}
    </span>
  );
}

function StatCell({ stat, index }: { stat: Stat; index: number }) {
  const [trigger, setTrigger] = useState(0);

  return (
    <div
      onMouseEnter={() => setTrigger((count) => count + 1)}
      className="group relative rounded-[4px] border border-line bg-paper-2/50 px-5 py-6 transition-[transform,border-color,background-color] duration-200 hover:border-ink/20 hover:bg-paper-2 motion-safe:hover:-translate-y-0.5 sm:px-6 sm:py-7"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[clamp(2.25rem,3.4vw,3rem)] font-normal leading-none tracking-[-0.025em] text-ink">
          <Counter value={stat.value} trigger={trigger} />
        </p>
        <span
          aria-hidden="true"
          className="mt-1 font-mono text-[11px] leading-4 tabular-nums tracking-[0.12em] text-mute"
        >
          0{index + 1}
        </span>
      </div>
      <p className="mt-4 flex items-center gap-2 text-[16px] font-medium leading-6 text-ink">
        <span className="size-1.5 shrink-0 rounded-[1px] bg-ink/50" aria-hidden="true" />
        {stat.label}
      </p>
      <p className="mt-1 text-[14px] leading-5 text-mute">{stat.detail}</p>
    </div>
  );
}

export default function Stats({ downloads }: { downloads?: number }) {
  const stats: Stat[] = downloads
    ? [
        {
          value: downloads,
          label: "npm downloads",
          detail: "Last week, fetched live from the npm registry",
        },
        ...STATS.slice(0, 3),
      ]
    : STATS;
  return (
    <section aria-label="Quorum at a glance" className="relative z-10 py-12 sm:py-16">
      <div className="wrap min-w-0">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat, index) => (
            <StatCell key={stat.label} stat={stat} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
