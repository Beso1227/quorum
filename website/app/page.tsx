import dynamic from "next/dynamic";
import Footer from "@/components/Footer";
import Hero from "@/components/Hero";
import { DeferredBackground } from "@/components/Deferred";
import SiteNav from "@/components/SiteNav";
import Stats from "@/components/Stats";

// Below-the-fold sections split into their own chunks (still prerendered to
// static HTML), so first paint only pays for hero + chrome.
const Pipeline = dynamic(() => import("@/components/Pipeline"));
const Pillars = dynamic(() => import("@/components/Pillars"));
const Agents = dynamic(() => import("@/components/Agents"));

export default function Home() {
  return (
    <>
      <DeferredBackground />
      <SiteNav />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero />
        <Stats />
        <Pipeline />
        <Pillars />
        <Agents />
      </main>
      <Footer />
    </>
  );
}
