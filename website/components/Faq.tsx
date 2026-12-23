"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { ArrowUpRight, Plus } from "lucide-react";
import { FAQS } from "@/lib/content";
import { cn, REPO_BLOB } from "@/lib/utils";
import { SplitHeading, SpotlightText } from "./ui/AnimatedText";
import SectionLabel from "./ui/SectionLabel";

export default function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const reduced = usePrefersReducedMotion();

  return (
    <section id="faq" className="relative overflow-hidden bg-paper">
      <div className="wrap relative z-10 grid gap-10 py-20 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16 lg:py-24">
        <div>
          <SectionLabel>FAQ</SectionLabel>
          <SplitHeading
            as="h1"
            lines={["Questions,", [{ text: "answered " }, { text: "honestly.", accent: true }]]}
            className="mt-4 text-[clamp(2rem,3.8vw,3rem)] font-normal leading-[1.1] tracking-[-0.025em]"
          />
          <SpotlightText
            text="No surprise triggers, no silent edits, no made-up results. If something isn't proven yet, we say so plainly."
            className="mt-5 max-w-[40ch] text-[18px] leading-[28px]"
          />
          <a
            href={`${REPO_BLOB}/README.md`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium leading-5 text-ink underline decoration-ink/30 underline-offset-4 transition-colors hover:decoration-ink"
          >
            Read the full README
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </a>
        </div>

        <div className="border-t border-line">
          {FAQS.map((item, index) => {
            const isOpen = open === index;
            const panelId = `faq-panel-${index}`;
            const buttonId = `faq-button-${index}`;
            return (
              <div key={item.q} className="border-b border-line">
                <h2>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpen(isOpen ? null : index)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-5 py-5 text-left"
                  >
                    <span
                      className={cn(
                        "text-[16px] font-medium leading-6 tracking-[-0.005em] transition-colors duration-200",
                        isOpen ? "text-ink" : "text-body group-hover:text-ink"
                      )}
                    >
                      {item.q}
                    </span>
                    <span
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-[4px] border transition-colors duration-300",
                        isOpen
                          ? "rotate-45 border-ink bg-ink text-paper"
                          : "border-line text-body group-hover:border-ink/30 group-hover:text-ink"
                      )}
                      aria-hidden="true"
                    >
                      <Plus className="size-4" />
                    </span>
                  </button>
                </h2>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      initial={reduced ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduced ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="max-w-[64ch] pb-6 pr-2 text-[16px] leading-6 text-body sm:pr-12">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
