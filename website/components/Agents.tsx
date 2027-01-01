import AgentShowcase from "./ui/AgentShowcase";
import { SplitHeading, SpotlightText } from "./ui/AnimatedText";
import SectionLabel from "./ui/SectionLabel";

export default function Agents() {
  return (
    <section id="agents" className="relative overflow-hidden border-t border-line pb-8 lg:pb-10">
      <div className="wrap relative z-10 pt-20 lg:pt-24">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <SectionLabel>Universal compatibility</SectionLabel>
            <SplitHeading
              as="h2"
              lines={["Any agent.", [{ text: "Any codebase.", accent: true }]]}
              className="mt-4 text-[clamp(2rem,3.8vw,3rem)] font-normal leading-[1.1] tracking-[-0.025em]"
            />
          </div>
          <SpotlightText
            text="Quorum adapts to whatever you're building — web, desktop, mobile, firmware, a monorepo or a legacy codebase — and its skill manager writes the same auto-recall routing into every agent's instructions, so your skills fire the same way everywhere. It never imposes rules that don't fit your project."
            className="max-w-[44ch] text-[18px] leading-[28px]"
          />
        </div>
      </div>

      {/* rotating agent showcase */}
      <AgentShowcase />
    </section>
  );
}
