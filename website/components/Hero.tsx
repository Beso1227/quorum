"use client";

import { motion } from "motion/react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { AGENT_INSTALL_PROMPT, TOP_AGENT_NAMES } from "@/lib/content";
import { REPO_BLOB } from "@/lib/utils";
import { SplitHeading, SpotlightText } from "./ui/AnimatedText";
import CopyButton from "./ui/CopyButton";

const EASE = [0.16, 1, 0.3, 1] as const;

export default function Hero() {
  const reduced = usePrefersReducedMotion();

  // Transform-only entrance for the above-the-fold furniture: content stays
  // painted from first load, so FCP/LCP do not depend on hydration or fades.
  const fade = (delay: number) => ({
    initial: reduced ? false : { y: 16 },
    animate: { y: 0 },
    transition: { duration: 0.7, ease: EASE, delay },
  });

  return (
    <section id="top" className="relative isolate overflow-hidden pt-[68px]">
      <div className="relative z-10 flex min-h-[calc(100svh-68px)] flex-col">
        <div className="wrap hero-wrap hero-scroll-fade flex min-w-0 flex-1 flex-col items-center justify-center py-6 text-center sm:py-8">
          <motion.p
            {...fade(0.05)}
            className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.16em] text-mute"
          >
            <span className="size-1.5 shrink-0 rounded-[1px] bg-ink/60" aria-hidden="true" />
            Open source <span className="text-ink/25">·</span> MIT License{" "}
            <span className="text-ink/25">·</span> Skill manager + review board
          </motion.p>

          <SplitHeading
            as="h1"
            mode="letter"
            immediate
            eager
            delay={0.12}
            lines={[
              "The first skill",
              "to unlock your",
              [{ text: "agent's ", accent: true }, { text: "potential.", accent: true }],
            ]}
            className="mt-5 text-[clamp(2.75rem,8.5vw,6rem)] font-normal leading-[1.02] tracking-[-0.03em]"
          />

          <SpotlightText
            text="Quorum is the milestone skill: a professional skill manager that makes your installed skills auto-recall, installs new ones through a security gate with verified copies and CLI shims, and health-checks skills, MCPs, and plugins — plus a senior engineering review board that audits your whole product with evidence and only changes code you approve."
            delay={0.45}
            eager
            className="mx-auto mt-5 max-w-[60ch] text-[clamp(1.0625rem,1.3vw,1.125rem)] leading-[1.55]"
          />

          <motion.div {...fade(0.68)} className="mx-auto mt-6 w-full text-center">
            <div
              role="group"
              aria-label="Agent install prompt"
              className="mx-auto flex w-fit max-w-full items-center gap-2 rounded-[4px] border border-line bg-paper-2/60 py-1.5 pl-4 pr-1.5 text-left"
            >
              <p className="min-w-0 py-0.5 text-[12.5px] leading-[1.55] text-body [overflow-wrap:anywhere] sm:text-[13px]">
                {AGENT_INSTALL_PROMPT}
              </p>
              <CopyButton
                text={AGENT_INSTALL_PROMPT}
                label="Copy prompt"
                copiedLabel="Copied"
                tone="light"
                compact
              />
            </div>
          </motion.div>
          <motion.p
            {...fade(0.74)}
            className="mt-4 flex flex-wrap items-center justify-center gap-x-1.5 text-[13px] leading-5 text-mute"
          >
            Published on npm and skills.sh — or install straight from GitHub.
            <a
              href={`${REPO_BLOB}/docs/installation.md`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center font-medium text-ink underline decoration-ink/30 underline-offset-4 transition-colors hover:decoration-ink"
            >
              Read the installation guide
            </a>
          </motion.p>
        </div>

        {/* agent ticker */}
        <motion.div
          initial={reduced ? false : { y: 12 }}
          animate={{ y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.9 }}
          className="hero-ticker relative z-10 w-full pb-5 sm:pb-8"
        >
          <p className="hero-ticker-label wrap mb-3 text-center font-mono text-[11px] uppercase leading-4 tracking-[0.16em] text-mute">
            Works with the agents you already use — 34 adapters
          </p>
          <div className="marquee mask-fade-x border-y border-line py-3.5">
            <div className="marquee-track">
              {[...TOP_AGENT_NAMES, ...TOP_AGENT_NAMES].map((name, index) => (
                <span
                  key={`${name}-${index}`}
                  aria-hidden={index >= TOP_AGENT_NAMES.length}
                  className="marquee-item flex items-center gap-3 px-6 font-mono text-[12px] uppercase leading-[18px] tracking-[0.14em] text-body"
                >
                  <span className="size-1.5 rounded-[1px] bg-ink/30" aria-hidden="true" />
                  {name}
                </span>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
