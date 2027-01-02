import { SplitHeading, SpotlightText } from "./ui/AnimatedText";
import SectionLabel from "./ui/SectionLabel";
import { FEATURES } from "@/lib/content";

export default function Features() {
  return (
    <section id="features" className="relative isolate overflow-hidden">
      <div className="wrap relative z-10 flex flex-col justify-center py-20 lg:py-24">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="max-w-2xl">
            <SectionLabel>Why install Quorum</SectionLabel>
            <SplitHeading
              as="h2"
              lines={["An expert review board,", [{ text: "inside your agent.", accent: true }]]}
              className="mt-4 text-[clamp(2rem,3.8vw,3rem)] font-normal leading-[1.1] tracking-[-0.025em]"
            />
          </div>
          <SpotlightText
            text="Your agent is fast — Quorum makes it careful. You set the scope, every claim carries evidence, nothing changes without your approval, and fixes are re-audited before anyone calls them done."
            className="max-w-[44ch] text-[18px] leading-[28px]"
          />
        </div>

        <div className="mt-12 border-t border-line">
          {FEATURES.map((feature, index) => (
            <div
              key={feature.id}
              className="grid gap-2 border-b border-line py-6 sm:grid-cols-[3rem_1fr_1.5fr] sm:gap-6 sm:py-7"
            >
              <span className="font-mono text-[11px] leading-5 tabular-nums text-mute" aria-hidden="true">
                0{index + 1}
              </span>
              <h3 className="text-[18px] font-medium leading-6 tracking-[-0.005em] text-ink">
                {feature.title}
              </h3>
              <p className="max-w-[68ch] text-[15px] leading-6 text-mute">
                {feature.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
