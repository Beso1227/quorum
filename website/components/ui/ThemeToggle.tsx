"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

const SUSPEND_CURSOR_EVENT = "quorum:cursor-suspend";
const RESUME_CURSOR_EVENT = "quorum:cursor-resume";

/* Shared theme store so every toggle on the page stays in sync. */
let currentDark =
  typeof document === "undefined" ? true : document.documentElement.classList.contains("dark");
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return currentDark;
}

function getServerSnapshot() {
  return true;
}

function publish(next: boolean) {
  currentDark = next;
  listeners.forEach((listener) => listener());
}

/** Match the browser-chrome colour to the theme actually shown. */
function syncThemeColor(dark: boolean) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#2b2622" : "#f4f0e8");
}

function applyTheme(next: boolean) {
  const root = document.documentElement;
  root.classList.toggle("dark", next);
  root.style.colorScheme = next ? "dark" : "light";
  syncThemeColor(next);
  publish(next);
}

function readStoredTheme(): "dark" | "light" | null {
  try {
    const value = localStorage.getItem("quorum-theme");
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

/**
 * Animated theme switch. With no stored choice the site follows the system
 * light/dark preference (including live OS changes); toggling saves an explicit
 * override in localStorage. The inline script in layout.tsx applies the theme
 * before first paint. On supporting browsers the switch plays a circular View
 * Transition reveal growing from the button.
 */
export default function ThemeToggle({ className }: { className?: string }) {
  const dark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const actual = document.documentElement.classList.contains("dark");
    if (actual !== currentDark) publish(actual);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const followSystem = () => {
      if (readStoredTheme() === null && media.matches !== currentDark) {
        applyTheme(media.matches);
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== "quorum-theme") return;
      const stored = readStoredTheme();
      const next = stored ? stored === "dark" : media.matches;
      if (next !== currentDark) applyTheme(next);
    };

    media.addEventListener("change", followSystem);
    window.addEventListener("storage", onStorage);
    return () => {
      media.removeEventListener("change", followSystem);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    syncThemeColor(dark);
  }, [dark]);

  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const next = !dark;

    const apply = () => {
      try {
        localStorage.setItem("quorum-theme", next ? "dark" : "light");
      } catch {
        /* storage may be unavailable — the toggle still works */
      }
      flushSync(() => applyTheme(next));
    };

    const doc = document as ViewTransitionDocument;
    if (reduced || typeof doc.startViewTransition !== "function") {
      apply();
      return;
    }

    const rect = buttonRef.current?.getBoundingClientRect();
    const x = event.clientX || (rect ? rect.left + rect.width / 2 : window.innerWidth - 64);
    const y = event.clientY || (rect ? rect.top + rect.height / 2 : 40);

    let transition: ReturnType<NonNullable<ViewTransitionDocument["startViewTransition"]>>;
    try {
      // Let the custom cursor step aside while the root View Transition
      // snapshots the page; otherwise its frozen snapshot would linger on top
      // of the reveal while the real pointer keeps moving.
      window.dispatchEvent(new Event(SUSPEND_CURSOR_EVENT));
      transition = doc.startViewTransition(apply);
    } catch {
      window.dispatchEvent(new Event(RESUME_CURSOR_EVENT));
      apply();
      return;
    }
    transition.finished.finally(() => {
      window.dispatchEvent(new Event(RESUME_CURSOR_EVENT));
    });
    transition.ready
      .then(() => {
        const radius = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y)
        );
        document.documentElement.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
          },
          {
            duration: 680,
            easing: "cubic-bezier(0.16, 1, 0.3, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {
        /* transition skipped — the theme is already applied */
      });
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Switch to light theme" : "Switch to dark theme"}
      data-theme-toggle=""
      data-theme={dark ? "dark" : "light"}
      className={cn(
        "group relative inline-grid size-11 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-[4px] border border-line bg-transparent text-body transition-colors duration-200 hover:border-ink/30 hover:text-ink",
        className
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {dark ? (
          <motion.span
            key="moon"
            initial={{ opacity: 0, rotate: -90, scale: 0.4 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 90, scale: 0.4 }}
            transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative grid place-items-center"
          >
            <Moon className="size-[17px]" />
          </motion.span>
        ) : (
          <motion.span
            key="sun"
            initial={{ opacity: 0, rotate: 90, scale: 0.4 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: -90, scale: 0.4 }}
            transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative grid place-items-center"
          >
            <Sun className="size-[17px]" />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
