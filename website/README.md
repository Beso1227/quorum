# Quorum website

The marketing site for **Quorum** — a fully animated landing page in a Warp-inspired design system (warm-dark canvas, off-white primary, hairlines, tight radii) plus a dedicated FAQ page at `/faq/`.

- **Stack:** Next.js 16 (App Router, static export) · React 19 · TypeScript · Tailwind CSS 4 · Motion 15 · Lenis (the page background stays CSS + a lightweight 2D canvas — no WebGL background)
- **Interactive background:** a fixed, theme-aware Canvas 2D layer behind the page sections — a dot field that bends around the pointer, neutral warm particles, a cursor spotlight with constellation threads and bursts on touch taps (mouse clicks stay quiet). The spotlight sticks to the cursor while the pointer is over the page and only drifts slowly on its own before the first pointer interaction or after the pointer leaves; it renders a static frame under `prefers-reduced-motion`
- **Custom cursor:** after the first mouse move the native cursor is replaced by four Quorum-styled shapes — a solid 24×28 arrow with rounded joins, a 24×28 pointing hand built from four rounded finger tiles and a palm, a 16×28 square-capped I-beam and a 24×28 crosshair with a solid square hub. The shape follows the hovered element (`pointer`, `text`/`vertical-text`, `crosshair`, otherwise arrow; text fields, `contenteditable` and selectable text get the I-beam, the radar chart card uses `data-cursor="crosshair"`, and `data-cursor="arrow|pointer|text|crosshair"` overrides any element). The I-beam only appears when the pointer is on rendered glyph line boxes, so blank background keeps the arrow. Each glyph is anchored at its own hot spot and samples the composited surface under it to pick whichever fixed brand tone has more contrast (brown over parchment/cream, cream over carbon/brown sections and always-dark bands). The pointer hand eases up on hover and dips on press, touch/pen devices keep native behavior, and `prefers-reduced-motion` drops the scale/color transitions. The theme toggle's circular View Transition parks the cursor during its snapshot so it never freezes over the reveal
- **Motion cadence:** every animation is time-based and rides the browser's display refresh clock — the interactive background, animated brand mark and Lenis smooth scroll share one `requestAnimationFrame` loop in `lib/motion-clock.ts` tuned for 144 Hz (`TARGET_REFRESH_HZ = 144`), while CSS animations/transitions and Motion use the same browser refresh clock. Nothing is stepped with 60 Hz timers, so a 144 Hz display gets 144 fps (60/120 Hz panels are limited only by their own refresh).
- **Agent showcase:** one automatic showcase for all 33 named agents in AGENTS order: each real brand mark (stored locally in `public/logos/`; single-colour marks are masked in theme ink) sits in a tight, hairline-bordered plate beside its name and install level, while a restrained, warm-neutral ambient wash (layered glow and drifting orbs) and a soft off-white halo breathe behind the plate. Hand-offs cycle through thirty springy motion families (boing, jelly, somersault, pop, sway, shove, zoom, wave, tumble, domino, stamp, hop, skew, slingshot, flip, shimmy, spin, sweep, unfold, bounce, peek, cartwheel, pulse, stretch, kick, tilt, bob, catapult, iris, burst) with alternating direction and staggered plate/name/meta entrances, including cause-and-effect impact moves where the logo somersaults, shoves, sweeps, kicks or catapults the name into place on a steady 3.6s cadence; there are no visible controls, and rotation pauses for keyboard focus (arrows browse, Space toggles pause), off-screen and hidden tabs. Reduced motion shows one static, arrow-browsable entry
- **Scroll-driven pipeline:** `components/Pipeline.tsx` pins the five stages on desktop (≥1024×640) and advances them as you scroll: the panel eases its height to hug the active stage, each stage swaps with a quick out-then-in crossfade (no overlapping text), the stepper highlight tracks the panel, and hairline progress segments plus a stage counter show how far you are. Mobile, short viewports and `prefers-reduced-motion` get the same stages as a stacked, read-top-to-bottom timeline
- **Interactive typography:** `components/ui/AnimatedText.tsx` provides `SplitHeading` (per-word or per-letter entrance, Instrument Serif italic accents and a pointer-following lift wave on the hero headline and section headings) and `SpotlightText` (word-by-word reveal with pointer-lit words for ledes, stage summaries and footer copy). Buttons, nav links, FAQ rows, stat counters and labels add their own hover motion; every effect collapses to static, fully legible text under `prefers-reduced-motion`
- **Animated brand mark:** `components/ui/QuorumMark.tsx` renders the five-seat Quorum mark used in the header, footer and 404 page. It mirrors the banner animation - the three filled seats brighten in turn, all five settle at quorum and the loop eases back on the same 5s timeline - driven by one shared `requestAnimationFrame` clock so every instance stays in sync. With `prefers-reduced-motion` it holds the fully lit quorum frame
- **Themes:** follows the system light/dark preference by default (including live OS changes); the animated toggle (circular View Transition reveal) overrides it and persists in `localStorage` (`quorum-theme`)
- **Design tokens:** Warp palette — dark canvas `#2b2622`, canvas-soft `#383330`, hairline `#3f3a36`, off-white primary `#f7f5f0`, body `#c9c0ad`, mute `#aea69c`; the light theme is a warm-parchment polarity flip (`#f4f0e8` canvas, `#2b2622` ink); fixed `carbon`/`cream` tokens keep always-dark bands consistent. Tight radii (3px buttons, 4px row cards, 6px panels), 1px hairline elevation, no soft drop-shadows and no chromatic brand accent
- **Typography:** Inter (display + body) + DM Mono (code, labels, terminal mockups) + Instrument Serif (occasional italic accent), self-hosted via `next/font`
- **Content & SEO:** every stat, stage, pillar, agent and FAQ lives in [`lib/content.ts`](lib/content.ts); metadata, Open Graph (a 1200×630 card that matches the clone-first install), JSON-LD (SoftwareApplication on the home page, FAQPage + breadcrumb on `/faq/`), a branded 404 page, `sitemap.xml`, `robots.txt`, `manifest.webmanifest`, a CSP meta policy and `public/llms.txt` are all generated from it. The hero paints from the first frame (transform-only entrance; stats render their real values server-side), so FCP/LCP do not wait on hydration. Icons are local PNGs in `public/` (32px favicon, 128px crest, 180px Apple touch icon, 192/512px manifest icons) and `public/.nojekyll` keeps GitHub Pages from filtering `_next/`

## Run locally

```bash
cd website
npm install
npm run dev        # http://localhost:3000
```

## Build

```bash
npm run build      # static export → website/out
npm run typecheck
npm run preview    # serves website/out at http://localhost:3000
```

To preview the exact GitHub Pages project-site layout (`/quorum/`), build with the
base path and serve `out` from a parent folder named after the repository:

```powershell
$env:NEXT_PUBLIC_BASE_PATH = "/quorum"
npm run build
New-Item -ItemType Directory -Force ../.preview/quorum | Out-Null
Copy-Item out/* ../.preview/quorum -Recurse -Force
npx serve ../.preview   # http://localhost:3000/quorum/
```

## Deploy to GitHub Pages

`.github/workflows/pages.yml` type-checks, builds and deploys on every push to `main` that touches `website/`.

One-time setup in the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

The workflow sets `NEXT_PUBLIC_BASE_PATH=/<repo-name>` and
`NEXT_PUBLIC_SITE_URL=https://<owner>.github.io/<repo-name>` so assets, canonical URLs and the
sitemap point at the project-site URL.
For a custom domain or user site served from the root, remove both env variables from the workflow
and update the fallback `SITE_URL` in `lib/utils.ts` (or set `NEXT_PUBLIC_SITE_URL` to the new
canonical origin and drop `NEXT_PUBLIC_BASE_PATH`).

Published URL (default): <https://beso1227.github.io/quorum/>

## Honest content rules

When editing copy, keep these true to the project state:

- The scoped npm package `@bhany_24/quorum` is published on npm — the site shows the npm install as primary and GitHub/clone as fallbacks.
- Host-level automatic activation is **unverified** until recorded in the compatibility matrix.
- Example scores, findings and commands are always labelled as samples.
