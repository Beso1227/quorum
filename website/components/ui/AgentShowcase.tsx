"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import type { Variants } from "motion/react";
import { AGENTS } from "@/lib/content";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { AGENT_LOGOS, AgentLogo, agentGlow } from "./AgentLogo";
import { buildHandoff } from "./agent-handoffs";
import type { AgentHandoff } from "./agent-handoffs";

/** Every named agent (the generic fallback entry has no brand mark). */
const NAMED = AGENTS.filter((agent) => Boolean(AGENT_LOGOS[agent.id]));

/** One steady cadence for every agent: dwell + the sequenced hand-off. */
const SLIDE_MS = 3600;

interface AgentSlideProps {
  agent: (typeof NAMED)[number];
  index: number;
  handoff: AgentHandoff;
  /** False under reduced motion: render the finished slide with no animation. */
  animated: boolean;
}

function AgentSlide({ agent, index, handoff, animated }: AgentSlideProps) {
  const words = agent.name.split(" ");
  const totalChars = words.join("").length;
  let charOrder = 0;

  const plateInner = (
    <>
      <span aria-hidden="true" className="agent-plate-halo" />
      <AgentLogo id={agent.id} className="agent-plate-logo" />
    </>
  );

  const metaInner = (
    <>
      <span aria-hidden="true" className="agent-meta-dot" />
      {agent.level}
    </>
  );

  return (
    <div
      className="agent-slide"
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${NAMED.length}: ${agent.name}`}
    >
      <div
        className="agent-identity"
        style={{ "--slide-glow": `rgb(${agentGlow(agent.id)})` } as CSSProperties}
      >
        {animated ? (
          <motion.div
            className="agent-plate"
            initial={handoff.plate.initial}
            animate={handoff.plate.animate}
            transition={handoff.plate.transition}
          >
            {plateInner}
          </motion.div>
        ) : (
          <div className="agent-plate">{plateInner}</div>
        )}

        <div className="agent-copy">
          <div className="agent-name">
            <span className="sr-only">{agent.name}</span>
            <span aria-hidden="true" className="agent-name-visual">
              {words.map((word, wordIndex) => (
                <Fragment key={`${word}-${wordIndex}`}>
                  <span className="agent-name-word">
                    {Array.from(word).map((char, charIndex) => {
                      const order = charOrder++;
                      const charAnim = handoff.char(order, totalChars);
                      return animated ? (
                        <motion.span
                          key={charIndex}
                          className="agent-name-char"
                          initial={charAnim.initial}
                          animate={charAnim.animate}
                          transition={charAnim.transition}
                        >
                          {char}
                        </motion.span>
                      ) : (
                        <span key={charIndex} className="agent-name-char">
                          {char}
                        </span>
                      );
                    })}
                  </span>
                  {wordIndex < words.length - 1 ? " " : null}
                </Fragment>
              ))}
            </span>
          </div>

          {animated ? (
            <motion.div
              className="agent-meta"
              initial={handoff.meta.initial}
              animate={handoff.meta.animate}
              transition={handoff.meta.transition}
            >
              {metaInner}
            </motion.div>
          ) : (
            <div className="agent-meta">{metaInner}</div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Agent carousel: one steady auto-advancing showcase for all 33 named agents.
 * Every hand-off is springy motion (30 families: boing, jelly, somersault,
 * pop, sway, shove, zoom, wave, tumble, domino, stamp, hop, skew, slingshot,
 * flip, shimmy, spin, sweep, unfold, bounce, peek, cartwheel, pulse, stretch,
 * kick, tilt, bob, catapult, iris, burst) with alternating direction, so no
 * two consecutive moves look the same. Impact families are cause-and-effect:
 * the plate performs the action (somersault, shove, domino tip, slingshot,
 * sweep, cartwheel, kick, catapult) and the name reacts a beat later as it is
 * shoved into place.
 * Sits over a brand-tinted ambient wash (layered glow + drifting orbs) and a
 * pulsing plate halo. Rotation pauses under keyboard focus (Space toggles it),
 * off-screen and hidden tabs. Reduced motion shows one static,
 * arrow-browsable entry.
 */
export default function AgentShowcase() {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [focused, setFocused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [docHidden, setDocHidden] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const inView = useInView(rootRef, { amount: 0.35 });
  const reduced = usePrefersReducedMotion();

  const total = NAMED.length;
  const active = NAMED[index];
  const handoff = buildHandoff(index, direction);
  const running = !reduced && inView && !focused && !docHidden && !userPaused;

  const slideVariants: Variants = {
    enter: handoff.slide.enter,
    center: handoff.slide.center,
    exit: handoff.slide.exit,
  };

  const go = useCallback((delta: number) => {
    setDirection(delta >= 0 ? 1 : -1);
    setIndex((current) => (current + delta + NAMED.length) % NAMED.length);
  }, []);

  // Document visibility pauses the auto-rotation.
  useEffect(() => {
    const update = () => setDocHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  // Auto-rotate on a fixed cadence. Scheduling from `index` restarts the timer
  // after a manual move, so the next hand-off is never off-beat.
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => go(1), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [running, index, go]);

  // Reduced motion parks on OpenCode and swaps instantly for manual navigation.
  useEffect(() => {
    if (!reduced) return;
    setDirection(1);
    setIndex(0);
    setUserPaused(false);
  }, [reduced]);

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      go(1);
    } else if (event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      setUserPaused((paused) => !paused);
    }
  }

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Supported agents carousel. Use the left and right arrow keys to browse, and Space to pause or resume."
      tabIndex={0}
      data-paused={running ? "false" : "true"}
      data-agent={active.id}
      data-handoff={handoff.id}
      onFocus={(event) => {
        // Only keyboard focus pauses the rotation; a mouse click should not
        // freeze the auto-advancing showcase.
        try {
          if ((event.target as HTMLElement).matches(":focus-visible")) setFocused(true);
        } catch {
          setFocused(true);
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
      onKeyDown={handleKeyDown}
      className="agent-showcase relative isolate mt-6 sm:mt-8"
      style={{ "--agent-glow": `rgb(${agentGlow(active.id)})` } as CSSProperties}
    >
      <p
        className="sr-only"
        aria-live={focused || userPaused || reduced ? "polite" : "off"}
        aria-atomic="true"
      >
        Showing {active.name}, {index + 1} of {total}.
        {reduced
          ? " Use the left and right arrow keys to browse."
          : userPaused
            ? " Automatic rotation is paused. Press Space to resume."
            : " Press Space to pause or resume."}
      </p>
      <p className="sr-only">
        Supported agents: {AGENTS.map((agent) => agent.name).join(", ")}, plus a generic fallback for
        other CLI agents.
      </p>

      <div aria-hidden="true" className="agent-ambient-stage">
        <div className="agent-ambient">
          <span className="agent-ambient-orb agent-ambient-orb-a" />
          <span className="agent-ambient-orb agent-ambient-orb-b" />
          <span className="agent-ambient-orb agent-ambient-orb-c" />
        </div>
      </div>

      <div className="wrap relative py-8 sm:py-9 lg:py-10">
        <div className="agent-stage">
          {reduced ? (
            <AgentSlide
              key={active.id}
              agent={active}
              index={index}
              handoff={handoff}
              animated={false}
            />
          ) : (
            <AnimatePresence initial={false} mode="wait">
              <motion.div
                key={active.id}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="absolute inset-0 z-10"
              >
                <AgentSlide agent={active} index={index} handoff={handoff} animated />
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>
    </div>
  );
}
