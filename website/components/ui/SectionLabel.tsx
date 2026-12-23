import { cn } from "@/lib/utils";

export default function SectionLabel({
  children,
  tone = "light",
  className,
}: {
  children: React.ReactNode;
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <p
      className={cn(
        "flex items-start gap-2.5 font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.16em]",
        tone === "dark" ? "text-cream-3" : "text-mute",
        className
      )}
    >
      <span
        className={cn("mt-[5px] size-1.5 shrink-0 rounded-[1px]", tone === "dark" ? "bg-cream/70" : "bg-ink/60")}
        aria-hidden="true"
      />
      <span>{children}</span>
    </p>
  );
}
