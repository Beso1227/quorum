import type { Metadata, Viewport } from "next";
import { DM_Mono, Instrument_Serif, Inter } from "next/font/google";
import "./globals.css";
import { DeferredCursor } from "@/components/Deferred";
import SmoothScroll from "@/components/ui/SmoothScroll";
import { TOP_AGENT_NAMES } from "@/lib/content";
import { asset, GITHUB_URL, jsonLdString, SITE_URL } from "@/lib/utils";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  variable: "--font-dm-mono",
  display: "swap",
  weight: ["400", "500"],
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  variable: "--font-instrument-serif",
  display: "swap",
  weight: "400",
  style: ["normal", "italic"],
});

const title = "Quorum — The First Skill to Install for Your AI Agent";
const description =
  "Quorum unlocks your coding agent's full potential: a professional skill manager with auto-recalling skills, SkillSpector-gated verified installs and CLI shims, MCP/plugin health checks — plus evidence-backed whole-product engineering audits. For OpenCode, Claude Code, Codex and 30+ agents.";
const ogImage = `${SITE_URL}/og.png`;
const ogImageAlt =
  "Quorum — the first skill to install: auto-recalling skills, gated verified installs, MCP/plugin health checks, and evidence-backed engineering audits.";

/* GitHub Pages cannot set response headers, so the strict same-origin policy is
   declared in the document head. Scripts and styles stay inline-compatible for
   the static export's bootstrap, JSON-LD payloads and next/font CSS.
   `unsafe-eval` is added in development only: React dev mode needs eval() for
   debugging features, and the overlay otherwise errors in local dev.
   Inline sinks, evaluated: the theme bootstrap below is a static string with no
   interpolation; JSON-LD is serialized via jsonLdString (lib/utils.ts), which
   escapes <, >, & and line separators. A meta-tag CSP cannot deliver
   frame-ancestors (browsers ignore it in meta), so clickjacking protection
   would need response headers — unavailable on GitHub Pages. Accepted residual
   risk for this static/marketing site; revisit if it moves to a host that can
   set headers. */
const contentSecurityPolicy = [
  "default-src 'self'",
  process.env.NODE_ENV === "development"
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  referrer: "strict-origin-when-cross-origin",
  title: {
    default: title,
    template: "%s · Quorum",
  },
  description,
  applicationName: "Quorum",
  category: "DeveloperApplication",
  keywords: [
    "Quorum",
    "AI engineering review board",
    "AI code review",
    "whole-product audit",
    "AI agent skill",
    "coding agent",
    "Claude Code",
    "Codex",
    "OpenCode",
    "Cursor",
    "software audit",
    "technical debt audit",
    "dependency audit",
    "security audit",
    "SEO audit",
    "software maintenance",
    "evidence-based code review",
    "open source developer tools",
    "skill manager",
    "agent skills",
    "auto-recall skills",
    "SkillSpector",
  ],
  authors: [{ name: "Basem Hany", url: "https://github.com/Beso1227" }],
  creator: "Basem Hany",
  publisher: "Basem Hany",
  alternates: {
    canonical: `${SITE_URL}/`,
  },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/`,
    siteName: "Quorum",
    locale: "en_US",
    title,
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
    title,
    description,
    images: [{ url: ogImage, alt: ogImageAlt }],
    creator: "@Beso1227",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [
      { url: asset("/favicon-32.png"), sizes: "32x32", type: "image/png" },
      { url: asset("/crest.png"), sizes: "128x128", type: "image/png" },
      { url: asset("/icon-192.png"), sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: asset("/apple-touch-icon.png"), sizes: "180x180", type: "image/png" }],
  },
  manifest: asset("/manifest.webmanifest"),
  appleWebApp: {
    capable: true,
    title: "Quorum",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false, address: false, email: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Updated to the active theme by the inline script and the theme toggle.
  themeColor: "#2b2622",
  colorScheme: "dark light",
};

// Follow the system light/dark preference unless the visitor picked a theme
// with the toggle. Runs before first paint so the theme never flashes.
const themeScript = `(function(){var r=document.documentElement;function sys(){try{return window.matchMedia("(prefers-color-scheme: dark)").matches}catch(e){return true}}function apply(dark){r.classList.toggle("dark",dark);r.style.colorScheme=dark?"dark":"light";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",dark?"#2b2622":"#f4f0e8")}var dark;try{var t=localStorage.getItem("quorum-theme");dark=t==="dark"||t==="light"?t==="dark":sys()}catch(e){dark=sys()}apply(dark)})();`;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "Quorum",
      description,
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#author` },
    },
    {
      "@type": "Person",
      "@id": `${SITE_URL}/#author`,
      name: "Basem Hany",
      url: "https://github.com/Beso1227",
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#software`,
      name: "Quorum",
      applicationCategory: "DeveloperApplication",
      applicationSubCategory: "AI code review and software audit",
      operatingSystem: "Windows, macOS, Linux",
      softwareVersion: "4.5.1",
      softwareRequirements: "Node.js 22 or newer",
      license: "https://opensource.org/licenses/MIT",
      url: `${SITE_URL}/`,
      downloadUrl: GITHUB_URL,
      codeRepository: GITHUB_URL,
      image: ogImage,
      screenshot: ogImage,
      description,
      featureList: [
        "Whole-product audit across engineering, product, UI/UX, security, infrastructure, docs and discoverability",
        "Five-stage workflow: Scope, Audit, Plan, Build and Verify — with approval gates before Audit, Plan and Build",
        "Read-only audit and planning; code only changes after a task-level plan is approved",
        "Findings cited with evidence and labelled Verified, Suspected or Unknown",
        "Honest 0–10 scoring across six engineering pillars, excluding out-of-scope areas",
        "Separate verdicts for product, UI/UX, discoverability, update health, security posture, platform and operational readiness",
        "33 named CLI agent adapters plus a generic fallback",
        "Optional companion integrations: Plannotator, Cloudflare Security Audit, Context7 and CodeGraph",
        "Open source under the MIT license",
      ],
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      author: { "@id": `${SITE_URL}/#author` },
      publisher: { "@id": `${SITE_URL}/#author` },
      isAccessibleForFree: true,
      sameAs: [GITHUB_URL],
    },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`dark ${inter.variable} ${dmMono.variable} ${instrumentSerif.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta httpEquiv="Content-Security-Policy" content={contentSecurityPolicy} />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }}
        />
      </head>
      <body className="font-sans antialiased">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <SmoothScroll>{children}</SmoothScroll>
        <DeferredCursor />
      </body>
    </html>
  );
}
