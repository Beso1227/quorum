import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import Faq from "@/components/Faq";
import GithubMark from "@/components/ui/GithubMark";
import SiteNav from "@/components/SiteNav";
import { FAQS } from "@/lib/content";
import { asset, GITHUB_URL, jsonLdString, SITE_URL } from "@/lib/utils";

const title = "FAQ — Questions, answered honestly";
const description =
  "Answers to common questions about Quorum: how audits start, what changes without permission, scope, evidence labels, privacy, pricing, updates, scoring, npm status and agent support.";
const ogImage = `${SITE_URL}/og.png`;
const ogImageAlt =
  "Quorum — AI engineering review board with whole-product audits, honest scores and a five-stage review pipeline.";

export const metadata: Metadata = {
  title,
  description,
  keywords: [
    "Quorum FAQ",
    "AI code review FAQ",
    "AI agent skill installation",
    "Quorum npm status",
    "engineering review board",
  ],
  alternates: {
    canonical: `${SITE_URL}/faq/`,
  },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/faq/`,
    siteName: "Quorum",
    locale: "en_US",
    title: `${title} · Quorum`,
    description,
    images: [
      {
        url: ogImage,
        width: 1200,
        height: 630,
        alt: ogImageAlt,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${title} · Quorum`,
    description,
    images: [{ url: ogImage, alt: ogImageAlt }],
    creator: "@Beso1227",
  },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/faq/#faq`,
      url: `${SITE_URL}/faq/`,
      name: title,
      description,
      inLanguage: "en",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#software` },
      mainEntity: FAQS.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.a,
        },
      })),
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${SITE_URL}/faq/#breadcrumb`,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: `${SITE_URL}/`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "FAQ",
          item: `${SITE_URL}/faq/`,
        },
      ],
    },
  ],
};

export default function FaqPage() {
  return (
    <>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: jsonLdString(faqJsonLd) }}
      />

      <SiteNav variant="page" />

      <main
        id="main"
        tabIndex={-1}
        className="relative min-h-[calc(100vh-68px)] overflow-hidden bg-paper pt-[68px] outline-none"
      >
        <div className="relative z-10">
          <Faq />
        </div>
      </main>

      <footer className="border-t border-line bg-paper">
        <div className="wrap flex flex-col items-center justify-between gap-3 py-6 text-center text-[12px] leading-4 text-mute sm:flex-row sm:text-left">
          <p>© 2026 Quorum · MIT License · Built with evidence, not claims.</p>
          <div className="flex items-center gap-4">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[3px] px-2 font-medium text-body transition-colors hover:text-ink"
            >
              <GithubMark className="size-3.5" />
              GitHub
              <ArrowUpRight className="size-3.5 opacity-70" aria-hidden="true" />
            </a>
            <a
              href={asset("/")}
              className="inline-flex min-h-11 items-center rounded-[3px] px-2 font-medium text-body transition-colors hover:text-ink"
            >
              Back to home
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
