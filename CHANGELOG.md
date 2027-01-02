# Changelog

All notable changes to Quorum are documented here.

## 4.5.2

### Fixed
- **Required exact-scope step in the audit selector:** after the user picks
  audit categories, the agent now always asks Step 3 — audit all subareas of
  the selected categories, or pick exactly which subareas — before starting.
  Previously subarea fine-tuning was optional ("only if requested"), so agents
  echoed the category pick and began investigating immediately. Picking
  categories alone no longer starts an audit; the exact final scope is echoed
  and confirmed first. Applies to `SKILL.md`, `assets/audit-selector.md`
  (including the plain-text fallback), `references/audit-selection.md`, and
  the OpenCode adapter.

### Changed
- **Dependabot ignores `@types/node` majors:** the types must track the
  supported Node 22 runtime line (`engines >=22`, CI on 22); 22.x updates
  still flow (#36).

## 4.5.1

### Fixed
- **Flaky installer-timeout test:** the `QUORUM_INSTALLER_TIMEOUT_MS` test used
  a 100 ms budget, which a fast warmed-up Ubuntu runner beats by genuinely
  completing the install. The budget is now 1 ms, which no installer can
  beat, so the timeout path is exercised deterministically on every platform.
  (v4.5.0's npm publish failed its verification step on this test; no v4.5.0
  package was published.)

## 4.5.0

### Added
- **`--allow-unsafe-links` flag:** escaping symlinks in a staged skill can be
  installed deliberately with `--allow-unsafe-links --yes`; they are
  materialised as copies (never recreated as links) and recorded in the scan
  record.
- **Dev lint gate:** ESLint (`no-undef` as error) and Prettier config as
  dev-only tooling; runtime dependencies remain zero.
- **Catalog parity test:** the 33 named agents are pinned identical across
  `adapters/`, `docs/agent-support.md`, and both installer catalogs.

### Changed
- **Install gate enforced:** high-severity internal audit findings now block
  confirmed installs (add/update/native), including under `--skip-scan`;
  previously only the external SkillSpector result could block.
- **`cli.js` split:** the 1,795-line module is now a façade over
  `cli-shared`/`cli-setup`/`cli-sync`/`cli-manage`/`cli-query` with an
  unchanged export surface and behaviour.
- **PowerShell installers stop on error:** `$ErrorActionPreference = 'Stop'`
  (matching bash `set -euo pipefail`); unknown options warn instead of failing
  parameter binding.
- **Dependabot surfaces majors:** the website npm entry no longer restricts
  to minor/patch; the moot root entry (zero dependencies) was dropped. The
  Pages workflow gained a failing `npm audit --audit-level=high` step.
- **Supported versions:** `SECURITY.md` now lists 4.5.x (and 4.4.x for
  security fixes).

### Fixed
- **Vault lock async safety:** `withLock` holds until an async function
  settles; stale-lock recovery checks PID liveness, not just age.
- **Bounded inputs:** audit reads are capped via `fstat` (512 KB),
  `walkFiles` has entry/depth caps with warnings, and MCP probe output is
  capped at 1 MiB (`output-too-large`).
- **Git hardening:** source/ref operands validated pre-spawn (no leading-dash
  or `ext::` smuggling), clones use a `--` separator, and credential-shaped
  substrings are redacted from error output.
- **Internal junction rebasing:** staged copies of internal symlinks now
  resolve inside the destination instead of back into the source tree.
- **Installer timeout:** the `quorum` wrapper bounds installer subprocesses
  (default 600s, `QUORUM_INSTALLER_TIMEOUT_MS`) with a distinct timeout error.
- **Test authenticity:** symlink security cases are mandatory on POSIX,
  truthiness assertions replaced with exact expectations, standalone
  uninstallers execute in CI, and `verify.py` is labelled structural-only.
- **Website:** `lucide-react` ^1.98.0 and `motion` ^15.1.0; version copies
  sync from `VERSION` via `website/scripts/sync-version.mjs`; preview uses
  pinned `serve` 14.2.8; `@types/node` aligned to Node 22.
- **Docs:** references count corrected to 19 with a filesystem drift check;
  `lib/` and `host/` added to the repo maps.

## 4.4.11

### Fixed
- **Website dev-mode console error:** the strict Content-Security-Policy
  meta blocked React's development-mode `eval()` debugging, showing an
  overlay error in local `next dev`. `unsafe-eval` is now included in the
  CSP only when `NODE_ENV=development`; production CSP is unchanged.
- **Manager skills now route:** generated routing blocks excluded reserved
  skills, so `quorum-skill-manager` and `quorum-update` never got auto-load
  rows — on a fresh machine the skill finder itself relied only on
  description matching and could be missed. Both now appear in generated
  routing (and coverage checks), and the manager template description leads
  with trigger language.

## 4.4.10

### Changed
- **Website polish and speed:** the hero now leads with the milestone
  positioning ("The first skill to unlock your agent's potential"), the
  canvas background and custom cursor defer until after first paint,
  below-fold sections split into separate chunks with
  `content-visibility` rendering skips, the redundant aurora blur and
  permanent `will-change` layers are removed, the blanket reduced-motion
  rule is replaced with per-animation handling (per Modern Web Guidance),
  and below-fold agent logos load lazily.

## 4.4.9

### Changed
- **Positioning refresh:** Quorum is now presented across the README, npm
  package metadata, website hero/metadata, and llms.txt as "the first
  essential skill to install to unlock your agent's full potential" — one
  install covering skill management (auto-recall routing, gated verified
  installs, CLI shims, find, unified health check) and the engineering
  review board. Also fixes a stale "Not on npm yet" line on the website.

## 4.4.8

### Changed
- **Simpler `@quorum` entry:** bare `@quorum` no longer asks a mode question.
  It goes straight to the core audit workflow (scope selector still first),
  while skill management is reached via the dedicated
  `quorum-skill-manager` skill — invoked directly or auto-loaded on explicit
  skill-management requests. One skill, one job; no dismissal-worthy popup.

## 4.4.7

### Fixed
- **Code Scanning spawn findings:** the MCP probe and CLI syntax-check spawns
  now use literal `cmd.exe` (no env-derived `ComSpec`), require absolute
  resolved commands, and carry justified `codeql[...]` suppressions. The two
  open medium alerts (#3, #5) were reviewed and dismissed as false positives:
  probing spawns only the user's own configured MCP servers (argv array, no
  shell, initialize/tools-list only), and syntax checks run fixed
  interpreters on files confined to the skill directory without executing
  them.

## 4.4.6

### Changed
- **README and package presentation:** professional marketing rewrite of the
  README top (value proposition, auto-recall highlights, quick start),
  explicit "actively maintained" callout telling users to run
  `quorum-update` for new features, richer npm description/keywords for
  search discovery, and a refreshed downloads badge snapshot synced to the
  live npm number.

## 4.4.5

### Fixed
- **`check` plugin resolution on Windows:** the global npm root is now
  queried through `cmd.exe`, since bare `npm` (a `.cmd` shim) cannot be
  spawned directly on Windows — globally installed plugins such as
  `context-mode` incorrectly reported as unresolved.

## 4.4.4

### Fixed
- **`check` on Windows:** command resolution now prefers `.exe`/`.cmd`/`.bat`
  shims over extensionless shell scripts that cannot be spawned, and plugin
  discovery reads both the `plugin` and `plugins` config keys. The manager
  skill's "health check" choice now explicitly means the unified `check`
  (all sections), not `doctor` alone.

## 4.4.3

### Added
- **`quorum skills check`** — one health report across everything: skills
  (doctor), MCP registrations in every detected host config (command
  resolution plus live initialize/tools-list probes for local servers),
  OpenCode plugins, installed runtime/hosts, and SkillSpector availability.
  Exits non-zero on errors; `--json` for agents, `--no-probe` to skip live
  MCP handshakes.

## 4.4.2

### Fixed
- **SkillSpector gate on Windows:** the scanner rejects `--output` file
  reports on Windows ("Safe file output is unsupported on this platform"),
  which made every real install fail closed. The gate now captures the
  JSON report from stdout (the documented integration) and writes the
  report file itself.

## 4.4.1

### Fixed
- **Over-length skill descriptions:** the Quorum skill's own description is
  shortened from 1,420 to 1,004 chars so it fits the 1,024-char host limit
  that previously left it flagged unhealthy on every machine. The
  description fixer also no longer applies the `Use when applicable: `
  prefix when doing so would push a description over the limit (it could
  turn a valid 1,018-char description into an invalid 1,039-char one).

## 4.4.0

### Added
- **Skill auto-discovery reliability:** `setup`/`sync` now generate and merge
  routing blocks (idempotent `quorum:skills-routing` markers, user content
  outside the markers preserved byte-for-byte, backed up before every write)
  into verified per-host instructions files — global skills to the global
  file, project skills to the project file via `sync --project`. This prevents
  the incident where 147 installed skills were mostly never loaded because
  hosts only advertise name + description and invocation is the model's
  discretionary tool call. `doctor` gains `routing.coverage`/`routing.stale`
  errors, `instructions.missing` and `description.triggers` warnings
  (`--strict` makes them errors), and `routing: unsupported` for hosts without
  a verified instructions file. `doctor --fix` / `sync --fix-descriptions`
  repair missing trigger language with the mechanical `Use when applicable: `
  prefix, preserving YAML scalar style and taking backups. `add` gains
  `--scope global|project` with the exact destination + instructions file in
  the preview, vault adds state plainly that they are not host-discoverable,
  and lifecycle commands (`remove`/`enable`/`disable`/`eject`/`update`)
  refresh routing for the affected scope.
- **Mandatory SkillSpector install gate:** `add` and `update` scan the staged
  skill copy with NVIDIA SkillSpector (`--no-llm` static analysis by default)
  before installing, following its README gate mapping — deny-tier verdicts
  block with the report saved beside the install backup, warning-tier needs
  explicit `--yes`, clean installs proceed, and a missing binary fails closed
  ( `--skip-scan` requires `--yes` and warns). Verdicts are recorded in skill
  metadata so `doctor` reports `scan.stale`/`scan.failed`.
- **Verified installs + CLI bundle installation:** every `add`/`update` now
  verifies the installed tree (hash-matches the staged copy, valid
  `SKILL.md`/description, declared CLI entries present and
  syntax-checked without executing them) and rolls back on hard failures.
  Skills carrying CLIs (`bin/` or `package.json` `bin`) get managed shims
  under `~/.quorum/bin/skills/<id>/`, recorded in skill metadata, listed in
  the routing block so agents call them when the skill applies, and checked
  by `doctor` (`cli.missing`).
- **Vercel skills CLI parity:** `add` accepts `owner/repo@skill`,
  `owner/repo@ref --skill name`, `github:` shorthand, and GitHub tree/blob
  deep links; nested monorepo layouts (`skills/<name>/SKILL.md`) resolve;
  `-g`/`-a`/`-s` alias `--global`/`--agent`/`--skill`; `add --list` previews a
  source without installing. New `find [query] [--owner OWNER] [--json]`
  searches skills.sh and prints ready-to-run Quorum install commands, so
  `quorum skills add vercel-labs/skills@find-skills` installs the upstream
  discovery skill through Quorum itself (SkillSpector-gated and verified like
  any other install).

### Fixed
- Refreshed the committed README dynamic badges from live data so weekly npm
  downloads and GitHub stars show their current values, and the release badge
  visible text matches its `aria-label`. README dynamic badge URLs now carry a
  `?v=<version>` cache-buster so merged updates appear immediately instead of
  behind raw.githubusercontent.com caching. The release checklist now includes
  refreshing badges and bumping that query, and the verifier checks each
  dynamic badge's visible value matches its `aria-label`.

## 4.3.0

### Added
- **Pro local skill manager (native-first):** `quorum skills` now discovers
  and manages skills in place across global, project-local, and custom roots:
  `roots` (list/add/remove custom roots), `list`, `inspect`, `enable` /
  `disable` (rename `SKILL.md` to `SKILL.md.quorum-disabled`, and flat
  `<id>.md` equivalents), backed-up `remove`, deterministic local `search`,
  heuristic `audit`, duplicate and metadata health checks, native `add --to
  DIR` tracking, and `update` for tracked skills. `--json` and
  `--scope`/`--host`/`--root` selectors work across discovery commands.
  Reserved Quorum entries are reported but never toggled or removed.
- **Quorum Skills is native-first by default:** `skills setup` installs only
  the `quorum-skill-manager` skill and leaves skills in their native roots.
  Vault storage is opt-in with `--vault`.

### Changed
- **Removed the skill router entirely:** the fallback-router skill, router
  subagent, always-on plugin, `router` command, router flags/model, and
  router templates/rules are gone. Docs, installer markers, host adapters,
  tests, and website content are router-free.
- Updated `docs/skill-manager.md`, `references/skill-manager.md`, README,
  installation, architecture, compatibility, and agent-support docs for the
  discovery/in-place manager and optional vault.
- Synced the installed OpenCode manager skill and runtime; uninstallers remove
  only owned runtime files and keep the vault and user skills.

### Removed
- Router subagent/plugin files and all experimental router commands and
  flags.

## 4.2.0

### Added
- **Quorum Skills (Stage 1, verified-first):** local skill vault at
  `~/.quorum/skill-vault/`, complete zero-dependency manager CLI (`quorum
  skills ...`), OpenCode reference bundle (always-on plugin rules, read-only
  router subagent, automatic manager skill), generic explicit-path adapter
  (`--skill-dir`, `--instructions-file`, `--rule-file`), Quorum entry menu
  (Skill manager & router settings / Audit / review), and `/skills` CLI
  commands: `setup`, `sync`, `host`, `list`, `inspect`, `add`, `update`,
  `enable`, `disable`, `remove`, `eject`, `backups`, `recover`, `search`,
  `audit`, `doctor`, `report`, `router`, and `runtime`.
- Safe adoption with preview-by-default (`--yes` to mutate), backups (newest
  three), atomic JSON, schema versioning, vault lock, journal recovery,
  quarantine collisions, symlink preservation, git add/update with exact
  commits, heuristic audit, doctor, and rough token report.
- Official installers copy owned manager runtime to `~/.quorum/bin` and
  `~/.quorum/lib`; uninstallers remove only owned runtime files and keep the
  vault and user skills.
- Docs: `docs/skill-manager.md`, `references/skill-manager.md`, README and
  compatibility/agent-support/architecture/installation notes.
- Measured impact and reproduction: `tests/skill-bench.js` runs four OpenCode
  prompts against isolated native and Quorum profiles. The recorded
  2026-12-26 example (180 vaulted skills, `opencode/hy4-flash-free`, 3 runs per
  condition) measured 18,746 -> 6,653 prompt tokens (-64.5%) on a one-word
  request and 58,889 -> 44,910 (-23.7%) when loading a vaulted skill, while
  routing-only prompts cost more due to the router subagent round-trip.
  Results are example measurements, not a general billing or speed guarantee;
  see `docs/skill-manager.md` and
  `docs/benchmarks/opencode-hy4-flash-free-2026-12-26.json`.

### Changed
- Hardened repository and release hygiene: package `files` exclusions keep
  environment files, caches, logs, archives, and temporary artifacts out of
  npm packages; Dependabot groups dependency updates; publish verification
  runs the skills CLI check and skills tests; static verification covers
  package exclusions, publish parity, and Dependabot grouping.
- Updated website dependency `lucide-react` from 1.94.0 to 1.96.0.

### Fixed
- Skills runtime resolves the home directory from the platform-native
  environment variable, keeping POSIX installs isolated to `HOME`.

## 4.1.1

- Validated the npm GitHub Actions trusted publisher for
  `@bhany_24/quorum@4.1.1`: publishing a GitHub Release through
  `.github/workflows/publish.yml` publishes with OIDC and automatic provenance
  (no long-lived npm token).
- Added `.github/workflows/publish.yml`: publishing a GitHub Release verifies
  the tag matches `package.json`, runs the test suite and package dry run, then
  publishes `@bhany_24/quorum` with npm OIDC trusted publishing (no long-lived
  token; automatic provenance). npm is configured with the GitHub Actions
  trusted publisher for `Beso1227/quorum` / `publish.yml` and requires 2FA for
  publishing with tokens disallowed.
- Published the scoped npm package **`@bhany_24/quorum@4.1.0`** (staged
  publish approved through npm 2FA). README, installation docs, website copy,
  CLI help and the issue template now use `npx @bhany_24/quorum` as the
  primary install, keeping GitHub and clone installs as fallbacks.
- Renamed the planned npm package from `@beso1227/quorum` to
  `@bhany_24/quorum` so the scope matches the publishing npm account
  (`bhany_24`); GitHub install and update commands are unchanged.
- Website: desktop pointers now use a Quorum-styled custom cursor with four
  solid shapes — a rounded arrow, a pointing hand built from rounded finger
  tiles and a palm, a square-capped I-beam and a crosshair with a square hub.
  Shapes follow the hovered element (`pointer`, text, `crosshair`, with a
  `data-cursor` override for arrow/pointer/text/crosshair; the whole radar
  chart card uses the crosshair). Text detection verifies the caret hit
  against the text node's rendered line boxes, so blank and animated
  backgrounds keep the arrow instead of falsely showing the I-beam. Each
  glyph is anchored at its own hot spot, drawn in the fixed cream/carbon brand
  tones and auto-contrasted against the composited surface under the pointer
  (brown over parchment/cream, cream over carbon/brown sections and
  always-dark bands). The pointer hand eases up on hover and dips on press,
  touch/pen input keeps native behavior, and `prefers-reduced-motion` drops
  the transitions. The theme toggle's circular View Transition parks the
  cursor during its snapshot so it never freezes over the reveal.
- Website: the cursor spotlight now stays anchored to the pointer while it is
  over the page instead of drifting away after 3.2 seconds of stillness. The
  interactive background, animated brand mark and Lenis smooth scroll now share
  one display-synced `requestAnimationFrame` clock tuned for 144 Hz
  (`TARGET_REFRESH_HZ = 144`), with frame-rate-independent canvas physics and a
  single cached dot-wobble pass so 60/120/144 Hz displays render smooth motion
  at their physical refresh rate (CSS, transitions and Motion already use that
  same refresh clock).
- README: replaced the live Shields.io downloads badge (which rendered as a
  mismatched red "PACKAGE NOT FOUND OR TOO NEW" plate while the package was
  unpublished) with a committed Warp-style `DOWNLOADS` badge from the custom
  badge renderer. It reads the npm weekly downloads API and shows the weekly
  download count (or `0` for a published package whose stats have not been
  aggregated yet; `PENDING` only when the package is not on npm), then picks
  up the live count when the badge snapshot is refreshed. The badge links to
  the npm package page. Also organized the badge block into balanced centered
  rows.

## 4.1.0

- Added **Context7** and **CodeGraph** as optional companions alongside
  Plannotator and Cloudflare Security Audit: new `integrations/context7.md` and
  `integrations/codegraph.md`, installer detection/guidance for existing MCP/
  CLI installs, and `--companions` values for `context7`, `codegraph`, `all`
  (all four), comma-separated combinations, plus existing `both`/`none`/
  `existing` shortcuts. Nothing is downloaded, executed, or configured
  silently.
- Added **test authenticity auditing** (`references/test-authenticity.md`):
  scans for generic, self-fulfilling, assertion-free, skipped, always-passing,
  or otherwise performative tests and counts them as missing coverage. Wired
  into project discovery, whole-product inspection, the Testing & CI/CD pillar,
  scorecard/report template, planning, implementation (red-before-green real
  tests), and post-implementation re-audit (revert/mutation spot-checks, no
  weakened assertions).
- Renamed the planned npm package to `@bhany_24/quorum` (CLI binary
  `quorum`), since the unscoped `quorum` name on npm belongs to an unrelated
  package. GitHub install and update commands are unchanged.
- Normalized repository layout and docs: `brand/` replaces the design-source
  directory, docs use lowercase kebab-case names, and the duplicated
  `config/invocation-tests.yaml` was removed in favor of `tests/prompts.json`.
- Removed legacy old-name detection, migration, backup cleanup, tests, and CI
  checks; installers now recognize only Quorum frontmatter and
  `.quorum-manifest.json`.
- Hardened CI and repository automation: actions pinned to full commit SHAs,
  least-privilege Pages permissions, job timeouts, ShellCheck and bash syntax
  checks for both scripts, Node.js 22 and macOS 26 runners, and Dependabot
  coverage for the website.
- Raised supported runtimes to Node.js 22+ and Python 3.12+, and updated
  `SECURITY.md` to list the 4.0.x series as supported.
- Removed the stale static `website/public/sitemap.txt` duplicate (the
  generated `sitemap.xml` is the single sitemap) and ignored the harness
  `.github/modernize/` directory; WOFF2 font assets are marked binary.

## 4.0.3

- Fixed the bash installer and uninstaller on Linux/macOS when no sibling
  install directory is present: `--status`, `--check-update`, and
  `--uninstall` no longer stop early under `set -e` while scanning paths.
  Empty scan results are now handled explicitly for install, status,
  check-update, update, and uninstall.
- Website metadata, footer, `llms.txt`, release badge snapshot, and docs now
  report the current version (4.0.3).
- Update channel for all existing installs (Quorum 4.0.0+):
  `npx --yes --allow-git=all github:Beso1227/quorum --update --yes` (the
  `--allow-git=all` flag is required by npm 12+).
- Includes the update-discovery changes from 4.0.2:
  `VERSION` is read from `main` on GitHub first, the npm fallback only accepts
  a package whose `repository.url` belongs to `Beso1227/quorum`, and installed
  copies are reported by `--status`/`--check-update` and replaced by the latest
  Quorum on `--update`.

## 4.0.2

- Update commands now pass `--allow-git=all` to `npx`. npm 12 disables
  git-sourced packages by default (`EALLOWGIT`), so
  `npx --yes github:Beso1227/quorum` failed before installing; the flag works
  on npm 10 through 12. Existing Quorum 4.0.0/4.0.1 installs can now update
  with `npx --yes --allow-git=all github:Beso1227/quorum --update ...`.

## 4.0.1

- Fixed update discovery so existing installs can reach the latest release:
  `--status` and `--check-update` read
  `raw.githubusercontent.com/Beso1227/quorum/main/VERSION` first (8 s timeout)
  instead of blindly trusting the unrelated third-party npm `quorum` package;
  the npm fallback is accepted only when the published package's
  `repository.url` belongs to `Beso1227/quorum`. Update hints point at GitHub
  (`github:Beso1227/quorum`); npm 12+ also needs `--allow-git=all` (see 4.0.2).
- This release is the only supported update target; previous releases and
  their tags were removed so installs cannot resolve to older builds.

## 4.0.0

- Renamed the project and skill to **Quorum**: GitHub repository
  `Beso1227/quorum`, npm package `@bhany_24/quorum` and CLI `quorum`
  (`npx @bhany_24/quorum`), skill id
  `quorum`, skill directories `.../skills/quorum`, manifest
  `.quorum-manifest.json`, backups under `~/.quorum/backups/`, and
  traceability IDs `Q-F/P/T/U/V/R`.
- New Quorum identity in the Warp design system: five-seat mark (three filled,
  a majority), warm-carbon and off-white palette, tight radii and hairlines;
  website, icons, social preview, README wording, install commands and site
  URLs all use the Quorum name.
- The website header, footer and 404 logo now plays the same five-seat quorum
  animation as the banner (`website/components/ui/QuorumMark.tsx`): seats
  brighten in turn, settle at full quorum and ease back, sharing one 5s clock
  and holding the fully lit mark under reduced motion.
- Added an animated 1200x320, 50fps GIF README banner (`banner.gif`) that steps
  through the five-stage review pipeline and settles on **Quorum reached**;
  its HTML source and deterministic frame renderer live in `brand/`.
  (50fps is the highest uniform rate GIF supports reliably; 60fps requires
  1cs frame delays that browsers clamp to 100ms.)
- Cross-OS installer hardening for Windows, macOS, and Linux: the Node CLI
  tries `powershell.exe` then `pwsh` on Windows and `bash` then `pwsh` on
  macOS/Linux, with a clear error if neither exists; PowerShell installers
  resolve the home directory from `USERPROFILE` or `HOME` and build paths with
  the host separator so they run under PowerShell 7 on any OS; bash scripts
  support Git Bash/WSL (`USERPROFILE` fallback, `.exe`/`.cmd`/`.bat` detection,
  `shasum`/`openssl` hash fallbacks) and macOS bash 3.2.
- Agent detection parity across shells (CLI or app config directory; ignores
  shell builtins such as `continue` when probing agent commands) and installers
  catalog all 33 named adapters plus the generic fallback.
- Any CLI agent is supported: `--agent NAME` accepts any simple lowercase id
  (letters, digits, `.`, `_`, `-`) via the generic fallback, and `--dest PATH`
  installs into an exact custom directory for named or unlisted agents across
  install, update, status, rollback, and uninstall. Destructive operations
  refuse to replace or remove directories whose `SKILL.md` is not
  Quorum's.
- CI now runs installer smoke tests on `ubuntu-latest`, `macos-15`, and
  `windows-latest`, PowerShell 7 installer smoke on Linux/macOS, and PowerShell
  syntax checks on all three OSes.
- README badges now show a small warm line icon (robot, globe, terminal,
  workflow, shield, tag, star, fork, issue, commit, people, etc.) instead of a
  plain dot, on flat Warp plates (warm-carbon fill, hairline border, 4px radius,
  off-white value, no gradients or neon accents). The static SVGs are generated
  from the same renderer with `python .github/scripts/render_badges.py --static`.
- Replaced the tall README workflow diagram with a compact left-to-right flow
  that fits in far less vertical space while keeping the three gated stages,
  scope selector, and re-audit visible.
- Consolidated all badge SVGs into `.github/badges/` on `main` and removed the
  separate orphan `badges` branch; README badge URLs now point at `main`. The
  Badges workflow validates rendering, and badge snapshots are refreshed on
  `main` before releases (protected `main` rejects bot pushes).

## 3.0.0

- Relicensed back to the **MIT License** — free for everyone to use, modify,
  distribute, and sell, with no copyleft or commercial-license restrictions.
- Removed the v2.0.0 dual-licensing files (`NOTICE`, `LICENSING.md`,
  `COMMERCIAL-LICENSE.md`, `TRADEMARK.md`, and the contributor agreements in
  `legal/`); no CLA is required for contributions.
- Installers copy `LICENSE` into installed skill directories.
- v2.0.0 was AGPL-3.0-only / commercial; v3.0.0 and later, like v1.1.1 and
  earlier, are MIT.

## 2.0.0

- Relicensed from MIT to a dual-license model: **GNU Affero General Public
  License v3.0 only (AGPL-3.0-only)** for free/open use (including commercial
  use that complies with AGPL sharing obligations), plus a **paid commercial
  license** for internal and closed-source embedding use without AGPL
  obligations.
- Added `NOTICE`, `LICENSING.md`, `COMMERCIAL-LICENSE.md`, `TRADEMARK.md`, and
  contributor agreements (`legal/ICLA.md`, `legal/CCLA.md`); contributions now
  require a CLA so they can be distributed under both licenses.
- Installers copy `LICENSE`, `NOTICE`, `LICENSING.md`, `COMMERCIAL-LICENSE.md`,
  `TRADEMARK.md`, and `legal/` into installed skill directories so distributions
  carry the license notices.
- Versions up to 1.1.1 were MIT; v2.0.0 and later are AGPL-3.0-only or
  commercial.

## 1.1.1

- Repository polish: GitHub Actions CI (static verification, CLI checks,
  package dry run, and installer smoke tests on Linux/Windows), Dependabot for
  GitHub Actions and npm, issue and pull-request templates, `SECURITY.md`,
  `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `.gitattributes`, and `.editorconfig`.
- LICENSE copyright holder clarified as Basem Hany (Beso1227); package author
  metadata added.

## 1.1.0

- Explicit update system: per-install `.quorum-manifest.json`, `--status`,
  `--check-update` (exit 10 when an update is available), `--rollback`,
  `--offline` registry skip, backup pruning (last 3 kept), and update/release
  docs. Installed skills are static snapshots and never self-update in the
  background. Backups live in `~/.quorum/backups/`, outside agent
  skill directories, so hosts cannot discover them as duplicate skills.
- Compact staged audit selector: mode -> 8-category multi-select (OpenCode
  `question` with `multiple: true`) -> optional subarea fine-tune, with a short
  text fallback instead of a giant single-choice checklist.
- OpenCode adapter documents multi-select question usage for the selector.
- README full workflow diagram (Mermaid) covering selector, stages, gates,
  companions, and updates.
- Installers read `VERSION`; verifier enforces version consistency across
  `VERSION`, `package.json`, and `CHANGELOG.md`.

## 1.0.0

Initial complete release.

- Canonical `SKILL.md` with discovery-optimized description and self-sufficient
  core workflow (automatic invocation, scope gate, three stages, evidence,
  scoring, report, memory, traceability, re-audit).
- 17 modular reference files covering every methodology area in the spec.
- 9 thin agent adapters (OpenCode, Codex, Claude Code, Cursor, Windsurf,
  Gemini CLI, GitHub Copilot, Cline, Roo Code).
- Independent companion adapters for Cloudflare Security Audit and Plannotator.
- User-controlled audit selector and ledgers/report/plan/finding templates.
- Safe cross-platform installers/uninstallers (bash + PowerShell) with review,
  backups, non-interactive flags, and official companion guidance.
- Static verifier and representative invocation prompts; honest compatibility
  matrix marking host activation as unverified until tested.
- README, installation guide, architecture, LICENSE, version.
- npm package with a cross-platform CLI wrapper; supported install method is
  `npx @bhany_24/quorum`.
