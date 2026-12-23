"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  iconOnly?: boolean;
  /** Slimmer button for inline use inside compact bars. */
  compact?: boolean;
  tone?: "dark" | "light";
}

export default function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  className,
  iconOnly = false,
  compact = false,
  tone = "dark",
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  }

  const toneClasses =
    tone === "dark"
      ? copied
        ? "border-cream bg-cream text-carbon"
        : "border-hairline bg-transparent text-cream-2 hover:border-cream/40 hover:bg-cream/[0.06] hover:text-cream"
      : copied
        ? "border-primary bg-primary text-on-primary"
        : "border-line bg-transparent text-ink hover:border-ink/30 hover:bg-ink/[0.05]";

  return (
    <>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? copiedLabel : label}
        data-copied={copied ? "true" : "false"}
        className={cn(
          "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-[3px] border font-medium leading-5 transition-colors duration-200 active:translate-y-px",
          compact ? "min-h-8 gap-1.5 px-2 text-[12.5px]" : "min-h-11 gap-2 px-4 text-[13px]",
          toneClasses,
          iconOnly && (compact ? "size-8 px-0" : "size-11 px-0"),
          className
        )}
      >
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {!iconOnly && (
          <span className={cn(compact && "hidden min-[420px]:inline")}>
            {copied ? copiedLabel : label}
          </span>
        )}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? `${copiedLabel}: ${label}` : ""}
      </span>
    </>
  );
}
