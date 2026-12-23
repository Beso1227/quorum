"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { motion, useInView } from "motion/react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;
const WAVE_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

export type HeadingSegment = { text: string; accent?: boolean };
export type HeadingLine = string | HeadingSegment[];

interface WordToken {
  text: string;
  accent: boolean;
  order: number;
}

interface LetterToken {
  char: string;
  accent: boolean;
  order: number;
}

function normalizeLines(lines: HeadingLine[]): HeadingSegment[][] {
  return lines.map((line) => (typeof line === "string" ? [{ text: line }] : line));
}

interface SplitHeadingProps {
  as?: "h1" | "h2" | "h3";
  lines: HeadingLine[];
  className?: string;
  id?: string;
  /** "letter" splits every character (hero display), "word" keeps words whole. */
  mode?: "word" | "letter";
  delay?: number;
  stagger?: number;
  /** Start the entrance on mount instead of waiting for the viewport. */
  immediate?: boolean;
  /**
   * Keep text painted from the first frame (transform-only entrance). Used for
   * the above-the-fold hero so FCP/LCP never wait for hydration or fades.
   */
  eager?: boolean;
  /** Letters / words lift in a wave that follows the pointer. */
  interactive?: boolean;
}

/**
 * Headline typography with a per-word or per-letter entrance and an
 * interactive pointer wave. Screen readers get a single clean aria-label
 * instead of fragmented glyphs.
 */
export function SplitHeading({
  as = "h2",
  lines,
  className,
  id,
  mode = "word",
  delay = 0,
  stagger,
  immediate = false,
  eager = false,
  interactive = true,
}: SplitHeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const reduced = usePrefersReducedMotion();
  const [hovered, setHovered] = useState<number | null>(null);
  const visible = immediate || inView;

  const normalized = useMemo(() => normalizeLines(lines), [lines]);
  const plainText = useMemo(
    () =>
      normalized
        .map((segments) => segments.map((segment) => segment.text).join(""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim(),
    [normalized]
  );

  const wordLines = useMemo(() => {
    let order = 0;
    return normalized.map((segments) => {
      const words: WordToken[] = [];
      for (const segment of segments) {
        for (const part of segment.text.split(/\s+/)) {
          if (!part) continue;
          words.push({ text: part, accent: Boolean(segment.accent), order: order++ });
        }
      }
      return words;
    });
  }, [normalized]);

  const letterLines = useMemo(() => {
    let order = 0;
    return normalized.map((segments) => {
      const words: { letters: LetterToken[] }[] = [];
      let current: LetterToken[] = [];
      const flush = () => {
        if (current.length) {
          words.push({ letters: current });
          current = [];
        }
      };
      for (const segment of segments) {
        for (const char of Array.from(segment.text)) {
          if (/\s/.test(char)) {
            flush();
            continue;
          }
          current.push({ char, accent: Boolean(segment.accent), order: order++ });
        }
      }
      flush();
      return words;
    });
  }, [normalized]);

  const letterStep = stagger ?? 0.024;
  const wordStep = stagger ?? 0.055;
  const Tag = as;
  const canHover = interactive && !reduced;

  function handleEnter(order: number, event: React.PointerEvent<HTMLSpanElement>) {
    if (!canHover || event.pointerType === "touch") return;
    setHovered(order);
  }

  // Reduced motion: a single quiet, fully legible heading with no transforms.
  if (reduced) {
    return (
      <Tag ref={ref} id={id} className={className} aria-label={plainText}>
        {normalized.map((segments, lineIndex) => (
          <span key={lineIndex} className="block">
            {segments.map((segment, index) => (
              <Fragment key={index}>
                <span className={cn(segment.accent && "accent-serif")}>{segment.text}</span>
                {index < segments.length - 1 && !segment.text.endsWith(" ") ? " " : null}
              </Fragment>
            ))}
          </span>
        ))}
      </Tag>
    );
  }

  if (mode === "letter") {
    return (
      <Tag
        ref={ref}
        id={id}
        className={className}
        aria-label={plainText}
        onPointerLeave={() => canHover && setHovered(null)}
      >
        {letterLines.map((words, lineIndex) => (
          <span key={lineIndex} className="block" aria-hidden="true">
            {words.map((word, wordIndex) => (
              <Fragment key={wordIndex}>
                {wordIndex > 0 ? " " : null}
                <span className="inline-block whitespace-nowrap">
                  {word.letters.map((letter) => {
                    const distance =
                      hovered === null ? Infinity : Math.abs(letter.order - hovered);
                    const lift =
                      distance === 0 ? -11 : distance === 1 ? -5.5 : distance === 2 ? -2 : 0;
                    const rotate =
                      distance === 0 ? (letter.order % 2 === 0 ? -4 : 4) : 0;
                    const scale = distance === 0 ? 1.07 : distance === 1 ? 1.02 : 1;
                    return (
                      <motion.span
                        key={letter.order}
                        className="inline-block will-change-transform"
                        initial={
                          eager
                            ? { y: 30, rotate: 5, scale: 0.94 }
                            : { opacity: 0, y: 30, rotate: 5, scale: 0.94 }
                        }
                        animate={
                          visible ? { opacity: 1, y: 0, rotate: 0, scale: 1 } : undefined
                        }
                        transition={{
                          duration: 0.75,
                          ease: EASE,
                          delay: delay + letter.order * letterStep,
                        }}
                      >
                        <span
                          onPointerEnter={(event) => handleEnter(letter.order, event)}
                          className={cn(
                            "inline-block origin-bottom transition-transform duration-500",
                            letter.accent && "accent-serif"
                          )}
                          style={{
                            transform: `translateY(${lift}px) rotate(${rotate}deg) scale(${scale})`,
                            transitionTimingFunction: WAVE_EASE,
                          }}
                        >
                          {letter.char}
                        </span>
                      </motion.span>
                    );
                  })}
                </span>
              </Fragment>
            ))}
          </span>
        ))}
      </Tag>
    );
  }

  return (
    <Tag
      ref={ref}
      id={id}
      className={className}
      aria-label={plainText}
      onPointerLeave={() => canHover && setHovered(null)}
    >
      {wordLines.map((words, lineIndex) => (
        <span key={lineIndex} className="block" aria-hidden="true">
          {words.map((word, wordIndex) => {
            const distance = hovered === null ? Infinity : Math.abs(word.order - hovered);
            const lift = distance === 0 ? -5 : distance === 1 ? -2 : distance === 2 ? -0.75 : 0;
            const scale = distance === 0 ? 1.04 : 1;
            return (
              <Fragment key={word.order}>
                {wordIndex > 0 ? " " : null}
                <motion.span
                  className="inline-block will-change-transform"
                  initial={
                    eager
                      ? { y: 22, rotate: 1.5 }
                      : { opacity: 0, y: 22, rotate: 1.5, filter: "blur(7px)" }
                  }
                  animate={
                    visible
                      ? eager
                        ? { y: 0, rotate: 0 }
                        : { opacity: 1, y: 0, rotate: 0, filter: "blur(0px)" }
                      : undefined
                  }
                  transition={{
                    duration: 0.7,
                    ease: EASE,
                    delay: delay + word.order * wordStep,
                  }}
                >
                  <span
                    onPointerEnter={(event) => handleEnter(word.order, event)}
                    className={cn(
                      "inline-block origin-bottom transition-transform duration-500",
                      word.accent && "accent-serif"
                    )}
                    style={{
                      transform: `translateY(${lift}px) scale(${scale})`,
                      transitionTimingFunction: WAVE_EASE,
                    }}
                  >
                    {word.text}
                  </span>
                </motion.span>
              </Fragment>
            );
          })}
        </span>
      ))}
    </Tag>
  );
}

const LIGHT_RADIUS = 130;

interface SpotlightTextProps {
  text: string;
  className?: string;
  /** "dark" is for the fixed carbon sections (Method, Footer). */
  tone?: "light" | "dark";
  delay?: number;
  /** Keep the paragraph painted from the first frame (see SplitHeading). */
  eager?: boolean;
  interactive?: boolean;
}

/**
 * Paragraph that reveals word by word and lights each word as the pointer
 * passes over it. Falls back to plain text under reduced motion.
 */
export function SpotlightText({
  text,
  className,
  tone = "light",
  delay = 0,
  eager = false,
  interactive = true,
}: SpotlightTextProps) {
  const ref = useRef<HTMLParagraphElement>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const centersRef = useRef<{ x: number; y: number }[] | null>(null);
  const frameRef = useRef(0);
  const pointRef = useRef({ x: 0, y: 0 });
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const reduced = usePrefersReducedMotion();

  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);

  useEffect(() => {
    if (reduced || !interactive) return;
    const container = ref.current;
    if (!container) return;

    const measure = () => {
      const rect = container.getBoundingClientRect();
      centersRef.current = wordRefs.current.map((node) => {
        if (!node) return { x: 0, y: 0 };
        const r = node.getBoundingClientRect();
        return {
          x: r.left - rect.left + r.width / 2,
          y: r.top - rect.top + r.height / 2,
        };
      });
    };

    const apply = () => {
      frameRef.current = 0;
      const rect = container.getBoundingClientRect();
      const px = pointRef.current.x - rect.left;
      const py = pointRef.current.y - rect.top;
      if (!centersRef.current) measure();
      const centers = centersRef.current;
      wordRefs.current.forEach((node, index) => {
        const center = centers?.[index];
        if (!node || !center) return;
        const distance = Math.hypot(center.x - px, center.y - py);
        const raw = Math.max(0, 1 - distance / LIGHT_RADIUS);
        const lit = raw * raw * (3 - 2 * raw);
        node.style.setProperty("--lit", lit.toFixed(3));
      });
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointRef.current.x = event.clientX;
      pointRef.current.y = event.clientY;
      if (!frameRef.current) frameRef.current = requestAnimationFrame(apply);
    };

    const invalidate = () => {
      centersRef.current = null;
    };

    const clear = () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = 0;
      }
      wordRefs.current.forEach((node) => node?.style.setProperty("--lit", "0"));
    };

    container.addEventListener("pointerenter", invalidate);
    container.addEventListener("pointermove", onMove, { passive: true });
    container.addEventListener("pointerleave", clear);
    window.addEventListener("resize", invalidate);
    return () => {
      clear();
      container.removeEventListener("pointerenter", invalidate);
      container.removeEventListener("pointermove", onMove);
      container.removeEventListener("pointerleave", clear);
      window.removeEventListener("resize", invalidate);
    };
  }, [reduced, interactive]);

  if (reduced) {
    return (
      <p ref={ref} className={cn("spot-text", tone === "dark" && "spot-text-dark", className)}>
        {text}
      </p>
    );
  }

  return (
    <p
      ref={ref}
      className={cn("spot-text", tone === "dark" && "spot-text-dark", className)}
    >
      {words.map((word, index) => (
        <Fragment key={`${word}-${index}`}>
          <motion.span
            className="inline-block"
            initial={
              eager
                ? { y: 12 }
                : { opacity: 0, y: 12, filter: "blur(4px)" }
            }
            animate={
              inView
                ? eager
                  ? { y: 0 }
                  : { opacity: 1, y: 0, filter: "blur(0px)" }
                : undefined
            }
            transition={{
              duration: 0.6,
              ease: EASE,
              delay: delay + Math.min(index, 24) * 0.014,
            }}
          >
            <span
              ref={(node) => {
                wordRefs.current[index] = node;
              }}
              className="spot-word"
            >
              {word}
            </span>
          </motion.span>
          {index < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </p>
  );
}
