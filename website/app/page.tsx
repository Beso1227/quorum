import dynamic from "next/dynamic";
import Footer from "@/components/Footer";
import Hero from "@/components/Hero";
import { DeferredBackground } from "@/components/Deferred";
import SiteNav from "@/components/SiteNav";
import Stats from "@/components/Stats";

// Below-the-fold sections split into their own chunks (still prerendered to
// static HTML), so first paint only pays for hero + chrome.
const Pipeline = dynamic(() => import("@/components/Pipeline"));
const Features = dynamic(() => import("@/components/Features"));
const Agents = dynamic(() => import("@/components/Agents"));

async function fetchDownloads(): Promise<number | undefined> {
  try {
    const res = await fetch("https://api.npmjs.org/downloads/point/last-week/@bhany_24/quorum");
    if (!res.ok) return undefined;
    const data = (await res.json()) as { downloads?: number };
    return typeof data.downloads === "number" ? data.downloads : undefined;
  } catch {
    return undefined;
  }
}

export default async function Home() {
  const downloads = await fetchDownloads();
  return (
    <>
      <DeferredBackground />
      <div aria-hidden="true" className="scroll-progress" />
      <SiteNav />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero />
        <Stats downloads={downloads} />
        <Pipeline />
        <Features />
        <Agents />
      </main>
      <Footer />
    </>
  );
}
