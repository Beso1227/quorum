import { ArrowUp, ArrowUpRight, Star } from "lucide-react";
import { FOOTER_COLUMNS } from "@/lib/content";
import { asset, GITHUB_URL } from "@/lib/utils";
import { SpotlightText } from "./ui/AnimatedText";
import GithubMark from "./ui/GithubMark";
import QuorumMark from "./ui/QuorumMark";

const TICKER = [
  "Whole-product audits",
  "Evidence-backed findings",
  "Honest 0–10 scoring",
  "Read-only until you approve",
  "Mandatory re-audit",
  "34 agent adapters",
];

export default function Footer() {
  return (
    <footer
      data-surface="dark"
      className="relative isolate overflow-hidden border-t border-hairline bg-carbon text-cream"
    >
      {/* Neutral marquee ticker */}
      <div className="marquee relative z-10 border-b border-hairline py-4">
        <div className="marquee-track">
          {[...TICKER, ...TICKER].map((item, index) => (
            <span
              key={`${item}-${index}`}
              aria-hidden={index >= TICKER.length}
              className="marquee-item flex items-center gap-5 px-6 font-mono text-[11.5px] uppercase leading-[18px] tracking-[0.18em] text-cream-3"
            >
              <span className="size-1.5 shrink-0 rounded-[1px] bg-cream/50" aria-hidden="true" />
              {item}
            </span>
          ))}
        </div>
      </div>

      <div className="wrap relative z-10">
        <div className="grid gap-8 py-12 sm:grid-cols-3 lg:gap-10 lg:py-16 xl:grid-cols-[1.9fr_1fr_1fr_1fr]">
          <div className="sm:col-span-3 xl:col-span-1">
            <a href="#top" className="inline-flex min-h-11 items-center gap-2.5">
              <QuorumMark className="size-[34px]" />
              <span className="text-[17px] font-medium leading-6 tracking-[-0.015em] text-cream">
                Quorum
              </span>
            </a>
            <SpotlightText
              tone="dark"
              text="The first skill to install for your AI agent: a professional skill manager (auto-recall routing, gated verified installs, MCP/plugin health checks) plus a universal engineering review board. One clear method, thin adapters for the agents you already use."
              className="mt-4 max-w-[38ch] text-[14px] leading-5"
            />
            <div className="mt-5 flex flex-wrap items-center gap-1.5">
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-[3px] px-3 text-[14px] font-medium leading-5 text-cream-2 transition-colors duration-200 hover:bg-cream/[0.06] hover:text-cream"
              >
                <GithubMark className="size-4" />
                GitHub
                <ArrowUpRight className="size-3.5 opacity-70" aria-hidden="true" />
              </a>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Star Quorum on GitHub"
                className="inline-flex min-h-11 items-center gap-2 rounded-[3px] px-3 text-[14px] font-medium leading-5 text-cream-2 transition-colors duration-200 hover:bg-cream/[0.06] hover:text-cream"
              >
                <Star className="size-4" aria-hidden="true" />
                Star on GitHub
              </a>
              <a
                href={asset("/faq/")}
                className="inline-flex min-h-11 items-center gap-2 rounded-[3px] px-3 text-[14px] font-medium leading-5 text-cream-2 transition-colors duration-200 hover:bg-cream/[0.06] hover:text-cream"
              >
                Read the FAQ
                <ArrowUpRight className="size-3.5 opacity-70" aria-hidden="true" />
              </a>
              <span className="inline-flex min-h-11 items-center gap-2 rounded-[4px] border border-hairline px-2.5 font-mono text-[11px] uppercase leading-4 tracking-[0.1em] text-cream-3">
                <span className="size-1.5 rounded-[1px] bg-cream/60" aria-hidden="true" />
                MIT License
              </span>
            </div>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.16em] text-cream-3">
                {column.title}
              </h2>
              <ul className="mt-2">
                {column.links.map((link) => {
                  const external = link.href.startsWith("http");
                  const href = external || link.href.startsWith("#") ? link.href : asset(link.href);
                  return (
                    <li key={link.label}>
                      <a
                        href={href}
                        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                        className="inline-flex min-h-11 items-center text-[14px] leading-5 text-cream-3 transition-colors duration-200 hover:text-cream"
                      >
                        {link.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Oversized wordmark with a neutral sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative z-10 select-none px-2 pb-5 pt-6"
      >
        <p className="wordmark whitespace-nowrap text-center text-[clamp(4rem,20vw,20rem)] font-medium leading-[0.82] tracking-[-0.055em]">
          QUORUM
        </p>
      </div>

      <div className="wrap relative z-10">
        <div className="flex flex-col items-center justify-between gap-4 border-t border-hairline py-7 text-center text-[12px] leading-4 text-cream-3 sm:flex-row sm:text-left">
          <p>© 2026 Quorum · MIT License · Built with evidence, not claims.</p>
          <div className="flex items-center gap-4">
            <p className="font-mono text-[11px] leading-4 tracking-[0.1em] text-cream-3">v4.5.2</p>
            <a
              href="#top"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[3px] px-2.5 text-[13px] font-medium leading-5 text-cream-2 transition-colors duration-200 hover:bg-cream/[0.06] hover:text-cream"
            >
              Back to top
              <ArrowUp className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
