import Agents from "@/components/Agents";
import Footer from "@/components/Footer";
import Hero from "@/components/Hero";
import InteractiveBackground from "@/components/InteractiveBackground";
import Pillars from "@/components/Pillars";
import Pipeline from "@/components/Pipeline";
import SiteNav from "@/components/SiteNav";
import Stats from "@/components/Stats";

export default function Home() {
  return (
    <>
      <InteractiveBackground />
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
