# Quorum brand assets

Design source for the Warp-aligned Quorum identity. This directory is not
included in the published npm package.

## Identity directions

**Chosen: 01 - Quorum.** Rolled out across the website, repository visuals,
package, CLI, skill, installers and docs: Quorum five-seat mark and crest,
favicons and app icons, manifest, metadata, OG/social image, header/footer
lockups, README banner and badges.

Concept sheet: [`concepts.html`](concepts.html) (self-contained; open in a browser)
Rendered sheet: [`concept-sheet.png`](concept-sheet.png)

The old crest was the Ember helmet. The three directions below replace it
with a restrained, editorial mark that matches the Warp site system: warm-dark
canvas `#2b2622`, off-white `#f7f5f0`, hairlines, tight radii, Inter + DM Mono +
occasional Instrument Serif italic, and no chromatic accent.

| # | Name | Mark | Fit |
|---|------|------|-----|
| 01 | **Quorum** (recommended) | Five seats, three filled — a majority reached | Directly names the review board and approval gates; short, neutral, editorial |
| 02 | **Assay** | Half-filled diamond — a sample split for testing | Ties to read-only analysis, evidence and honest measurement; most distinctive |
| 03 | **Rubric** | Six hairline cells, one scored | Ties to the six engineering pillars and 0–10 scoring; most literal |

All three marks live in `48×48` SVGs and are tested at 32 / 24 / 16 px and on the
dark and light header surfaces inside the concept sheet.

## Rollout status

- Applied to the **website**: assets in `website/public/` (`crest.png`,
  `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`,
  `og.png`), metadata/JSON-LD/manifest, `llms.txt`, header/footer lockups,
  footer wordmark and public brand copy.
- Repository identity: package and CLI `quorum` (`bin/quorum.js`), skill
  `name: quorum`, `~/.quorum` backups, `.quorum-manifest.json`, `Q-*` IDs,
  GitHub URLs `Beso1227/quorum`.
- Updated repository visuals: `.github/badges/banner.gif` (animated README
  banner), `banner-poster.png` (poster), `.github/badges/icon.png`,
  Warp-style badge plates, and `.github/badges/social-preview.png`.

## Files

- `concepts.html` — full concept sheet (dark/light header mockups, favicon scales, palette)
- `concept-sheet.png` — rendered sheet
- `quorum-mark.svg`, `assay-mark.svg`, `rubric-mark.svg` — standalone marks
- `quorum-og.html` — source for the 1200×630 Quorum OG card
- `quorum-banner.html` — deterministic 1200×320 animated README banner source
- `render-quorum-banner.mjs` — captures 250 frames with Playwright and encodes the 50fps `.github/badges/banner.gif` via ffmpeg (highest uniform GIF rate; 60fps needs 1cs delays browsers clamp to 100ms)
- `banner-poster.png` — first-frame poster of the animated banner
- `render-quorum-assets.mjs` — renders the site icons, OG card and social preview from the Quorum mark
- `fonts/` — local Inter / DM Mono / Instrument Serif Latin subsets for the sheet and banner
