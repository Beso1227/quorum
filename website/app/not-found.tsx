import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import GithubMark from "@/components/ui/GithubMark";
import { asset, GITHUB_URL } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Page not found",
  description:
    "The page you were looking for could not be found on the Quorum website. Return home or read the FAQ.",
  robots: { index: false, follow: true },
  alternates: { canonical: null },
};

export default function NotFound() {
  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-line bg-paper">
        <div className="wrap flex h-[68px] items-center justify-between gap-4">
          <a
            href={asset("/")}
            className="flex min-h-11 items-center gap-2.5"
            aria-label="Quorum — home"
          >
            <img
              src={asset("/crest.png")}
              alt=""
              width={36}
              height={36}
              className="size-9 rounded-[4px] ring-1 ring-line"
            />
            <span className="text-[17px] font-medium leading-6 tracking-[-0.015em] text-ink">
              Quorum
            </span>
          </a>
          <a
            href={asset("/faq/")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[3px] px-2 text-[14px] font-medium leading-5 text-body transition-colors duration-200 hover:bg-ink/[0.05] hover:text-ink"
          >
            FAQ
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </a>
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="relative isolate overflow-hidden bg-paper pt-[68px] outline-none"
      >
        <div className="wrap relative z-10 flex min-h-[calc(100svh-68px)] flex-col items-center justify-center py-20 text-center">
          <p className="flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.16em] text-mute">
            <span className="size-1.5 rounded-[1px] bg-ink/50" aria-hidden="true" />
            404 · Page not found
          </p>
          <h1 className="mt-5 max-w-[18ch] text-[clamp(2.5rem,5.6vw,4rem)] font-normal leading-[1.06] tracking-[-0.025em] text-ink">
            This page isn&apos;t part of{" "}
            <span className="accent-serif">the record.</span>
          </h1>
          <p className="mt-5 max-w-[52ch] text-[clamp(1rem,1.3vw,1.125rem)] leading-[1.55] text-body">
            The link may be outdated or mistyped. Head back to the home page, or read the FAQ for
            how Quorum audits, scores and installs.
          </p>
          <div className="mt-8 flex w-full max-w-md flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:items-center">
            <a href={asset("/")} className="btn btn-primary">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to home
            </a>
            <a href={asset("/faq/")} className="btn btn-secondary">
              Read the FAQ
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </a>
          </div>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-7 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-body underline decoration-line underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
          >
            <GithubMark className="size-3.5" />
            Visit Quorum on GitHub
          </a>
        </div>
      </main>

      <footer className="border-t border-line bg-paper">
        <div className="wrap flex flex-col items-center justify-between gap-3 py-6 text-center text-[12px] leading-4 text-mute sm:flex-row sm:text-left">
          <p>© 2026 Quorum · MIT License · Built with evidence, not claims.</p>
          <a
            href={asset("/")}
            className="inline-flex min-h-11 items-center rounded-[3px] px-2 font-medium text-body transition-colors hover:text-ink"
          >
            Home
          </a>
        </div>
      </footer>
    </>
  );
}
