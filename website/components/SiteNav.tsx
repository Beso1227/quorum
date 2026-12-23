"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { NAV_LINKS } from "@/lib/content";
import { asset, cn, GITHUB_URL, REPO_BLOB } from "@/lib/utils";
import GithubMark from "./ui/GithubMark";
import ThemeToggle from "./ui/ThemeToggle";

const SECTION_IDS = NAV_LINKS.map((link) => link.href.slice(1));
const INSTALL_URL = `${REPO_BLOB}/docs/INSTALLATION.md`;

export default function SiteNav({ variant = "home" }: { variant?: "home" | "page" }) {
  const isHome = variant === "home";
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const hrefFor = (hash: string) => (isHome ? hash : `${asset("/")}${hash}`);
  const homeHref = isHome ? "#top" : asset("/");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!isHome) return;
    const sections = SECTION_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (!sections.length) return;
    // The hero is the "no section active" anchor: while it is in the reading
    // band, no nav item should stay highlighted.
    const top = document.getElementById("top");
    const visible = new Set<string>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        if (top && visible.has(top.id)) {
          setActive(null);
          return;
        }
        const current = sections.find((section) => visible.has(section.id));
        setActive(current ? current.id : null);
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: [0, 0.2, 0.5] }
    );
    if (top) observer.observe(top);
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [isHome]);

  useEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    const trigger = menuButtonRef.current;
    if (!menu) return;

    const getFocusable = () =>
      Array.from(
        menu.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.getClientRects().length > 0);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement as HTMLElement | null;
      if (event.shiftKey) {
        if (!current || !menu.contains(current) || current === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!current || !menu.contains(current) || current === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const onResize = () => {
      if (window.innerWidth >= 1024) setOpen(false);
    };

    // The overlay covers the page: make everything except the header and the
    // menu inert so focus, pointer events and screen readers stay inside it.
    const inerted: HTMLElement[] = [];
    Array.from(document.body.children).forEach((child) => {
      if (!(child instanceof HTMLElement)) return;
      if (child.contains(menu) || (trigger && child.contains(trigger))) return;
      if (child.inert) return;
      child.inert = true;
      inerted.push(child);
    });

    const frame = requestAnimationFrame(() => {
      const initial = getFocusable()[0] ?? menu;
      initial.focus({ preventScroll: true });
    });

    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      inerted.forEach((el) => {
        el.inert = false;
      });
      // Hand focus back to the menu button unless the visitor moved it elsewhere.
      const focused = document.activeElement;
      if (trigger && (menu.contains(focused) || focused === document.body || focused === null)) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = previous;
    };
  }, [open]);

  const solid = scrolled || open || !isHome;

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-colors duration-200",
          solid ? "bg-paper" : "bg-transparent"
        )}
      >
        <nav
          className="wrap grid h-[68px] grid-cols-[1fr_auto] items-center gap-4 lg:grid-cols-[1fr_auto_1fr]"
          aria-label="Primary"
        >
          <a
            href={homeHref}
            className="group flex min-h-11 shrink-0 items-center gap-2.5 justify-self-start"
            aria-label={isHome ? "Quorum — back to top" : "Quorum — home"}
            onClick={() => setOpen(false)}
          >
            <img
              src={asset("/crest.png")}
              alt=""
              width={36}
              height={36}
              className="size-9 rounded-[4px] ring-1 ring-line transition-opacity duration-200 group-hover:opacity-85"
            />
            <span className="hidden text-[17px] font-medium leading-6 tracking-[-0.015em] text-ink min-[360px]:inline">
              Quorum
            </span>
          </a>

          <ul className="hidden items-center gap-0.5 justify-self-center lg:flex">
            {NAV_LINKS.map((link) => {
              const isActive = isHome && active === link.href.slice(1);
              return (
                <li key={link.href}>
                  <a
                    href={hrefFor(link.href)}
                    aria-current={isActive ? "true" : undefined}
                    className={cn(
                      "relative inline-flex min-h-11 items-center rounded-[3px] px-2.5 py-2 text-[14px] font-medium leading-5 transition-colors duration-200",
                      isActive ? "text-ink" : "text-body hover:text-ink"
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 rounded-[3px] bg-ink/[0.07]"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      />
                    )}
                    <span className="relative">{link.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center justify-self-end">
            {/* Desktop actions */}
            <div className="hidden items-center gap-1.5 lg:flex">
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Quorum on GitHub"
                className="inline-flex min-h-9 items-center gap-2 rounded-[3px] px-3 text-[14px] font-medium leading-5 text-body transition-colors duration-200 hover:bg-ink/[0.05] hover:text-ink"
              >
                <GithubMark className="size-4" />
                GitHub
              </a>
              <ThemeToggle />
            </div>

            {/* Mobile actions */}
            <div className="flex items-center gap-1.5 lg:hidden">
              <ThemeToggle className="size-11" />
              <button
                ref={menuButtonRef}
                type="button"
                className="inline-flex size-11 items-center justify-center rounded-[4px] border border-line bg-transparent text-ink transition-colors duration-200 hover:border-ink/30"
                aria-expanded={open}
                aria-controls="mobile-menu"
                aria-label={open ? "Close menu" : "Open menu"}
                onClick={() => setOpen((value) => !value)}
              >
                {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
              </button>
            </div>
          </div>
        </nav>

        {/* 1px hairline as an overlay so the bar stays exactly 68px tall */}
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 h-px transition-colors duration-200",
            solid ? "bg-line" : "bg-transparent"
          )}
        />
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={menuRef}
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            tabIndex={-1}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="fixed inset-x-0 bottom-0 top-[68px] z-40 overflow-y-auto overscroll-contain border-t border-line bg-paper lg:hidden"
          >
            <nav aria-label="Mobile" className="wrap flex min-h-full flex-col justify-between gap-8 py-7">
              <div>
                <p className="mb-3 font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.16em] text-mute">
                  Explore
                </p>
                <ul className="flex flex-col border-t border-line">
                  {NAV_LINKS.map((link, index) => {
                    const isActive = isHome && active === link.href.slice(1);
                    return (
                      <motion.li
                        key={link.href}
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.035 * index, duration: 0.26 }}
                        className="border-b border-line"
                      >
                        <a
                          href={hrefFor(link.href)}
                          aria-current={isActive ? "true" : undefined}
                          onClick={() => setOpen(false)}
                          className="group flex items-center justify-between py-4"
                        >
                          <span
                            className={cn(
                              "flex items-baseline gap-3 text-[20px] font-normal leading-7 tracking-[-0.015em] transition-[transform,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1",
                              isActive ? "text-ink" : "text-body group-hover:text-ink"
                            )}
                          >
                            <span className="font-mono text-[11px] font-medium leading-4 tracking-[0.16em] text-mute">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            {link.label}
                          </span>
                          <ArrowUpRight
                            className="size-5 text-mute transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink"
                            aria-hidden
                          />
                        </a>
                      </motion.li>
                    );
                  })}
                </ul>
              </div>
              <div className="flex flex-col gap-2 pb-4">
                <a
                  href={INSTALL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary w-full"
                  onClick={() => setOpen(false)}
                >
                  Install Quorum
                  <ArrowUpRight className="size-4" aria-hidden />
                </a>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary w-full"
                  onClick={() => setOpen(false)}
                >
                  <GithubMark className="size-4" />
                  View on GitHub
                </a>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
