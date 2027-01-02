# Architecture

One canonical methodology, many thin adapters, four independent companions,
and an optional local skill vault / manager under `lib/skills/` with host
templates under `host/`.

```
Quorum/
├── SKILL.md                      # canonical entry point + self-sufficient core
├── README.md CHANGELOG.md CONTRIBUTING.md CODE_OF_CONDUCT.md SECURITY.md
├── LICENSE VERSION package.json package-lock.json
├── .editorconfig .gitattributes .gitignore
├── bin/
│   └── quorum.js                 # npx CLI wrapper (delegates to install/ scripts)
├── lib/
│   └── skills/                   # skills manager runtime modules (zero dependencies; cli.js is the façade)
├── host/
│   └── shared/                   # manager-skill + quorum-update templates, routing rules
├── references/                   # 19 modular methodology files (progressive disclosure)
│   ├── automatic-invocation.md   # discovery config per host
│   ├── audit-selection.md        # mandatory scope selector + ledger
│   ├── project-discovery.md      # dynamic repo/stack mapping
│   ├── whole-product-inspection.md
│   ├── engineering-assessments.md # six pillars + 12-section report
│   ├── ui-ux.md
│   ├── seo-aeo-geo.md
│   ├── software-maintenance.md   # update engine, 3 modes
│   ├── security.md               # native fallback + coordination
│   ├── specialist-roles.md       # review board
│   ├── subagent-orchestration.md
│   ├── evidence-verification.md
│   ├── test-authenticity.md      # real vs generic/performative tests
│   ├── planning.md               # Stage 2
│   ├── implementation.md         # Stage 3
│   ├── persistent-memory.md
│   ├── traceability.md           # Q-F/P/T/U/V/R IDs
│   ├── post-implementation-verification.md
│   └── skill-manager.md            # skill discovery/management entry
├── adapters/                     # 33 named host mappings + generic fallback (34 files)
│   ├── opencode.md codex.md claude-code.md cursor.md windsurf.md
│   ├── gemini-cli.md github-copilot.md cline.md roo-code.md aider.md
│   ├── continue.md sourcegraph-cody.md tabnine.md amazon-q.md jetbrains-junie.md
│   ├── kiro.md trae.md qwen-code.md augment-code.md openhands.md devin.md
│   ├── goose.md zed.md void.md kilo-code.md crush.md amp.md droid.md replit.md
│   ├── antigravity.md codebuddy.md iflow-cli.md codebuff.md
│   └── generic.md                # fallback for any future agent
├── integrations/                 # independent companions (adapters around them)
│   ├── cloudflare-security-audit.md
│   ├── plannotator.md
│   ├── context7.md               # optional current library docs (MCP/CLI)
│   └── codegraph.md              # optional local indexed code exploration
├── assets/                       # selector + ledger/finding/report/plan templates
│   ├── audit-selector.md
│   ├── scope-ledger-template.md
│   ├── finding-template.md
│   ├── report-template.md
│   └── plan-template.md
├── config/
│   └── agents/openai.yaml        # Codex implicit invocation (copied on install)
├── install/                      # cross-OS installers/uninstallers
│   ├── install.sh install.ps1
│   └── uninstall.sh uninstall.ps1
├── tests/                        # static verifier + invocation prompts
│   ├── verify.py
│   ├── prompts.json
│   └── README.md
├── docs/
│   ├── architecture.md           # this file
│   ├── installation.md           # install/update/rollback/uninstall
│   ├── compatibility-matrix.md   # honest verified vs unverified status
│   ├── agent-support.md          # coverage policy
│   └── skill-manager.md          # skills manager guide
├── brand/                        # visual design source (not shipped in npm package)
│   ├── README.md
│   ├── concepts.html concept-sheet.png
│   ├── quorum-mark.svg assay-mark.svg rubric-mark.svg
│   ├── quorum-banner.html render-quorum-banner.mjs banner-poster.png
│   ├── quorum-og.html render-quorum-assets.mjs
│   └── fonts/
├── website/                      # Next.js static site (not shipped in npm package)
│   ├── app/ components/ lib/ public/
│   ├── README.md .gitignore next.config.ts postcss.config.mjs
│   └── package.json package-lock.json tsconfig.json
├── .githooks/                    # pre-push guard (enable: git config core.hooksPath .githooks)
└── .github/                      # CI, Pages, badges, issue/PR templates
    ├── workflows/                # ci.yml, publish.yml, pages.yml, badges.yml
    ├── scripts/render_badges.py
    ├── badges/                   # committed SVG/GIF/PNG visuals used by README
    ├── ISSUE_TEMPLATE/
    ├── dependabot.yml
    └── PULL_REQUEST_TEMPLATE.md
```

## Design rules

### Organization

- **Shipped contract:** `SKILL.md`, `references/`, `assets/`, `adapters/`,
  `integrations/`, `config/`, `bin/`, `lib/`, `host/`, and `install/` ship in
  the npm package (`package.json` → `files`). Their paths are a product
  contract — the skill format, the installer, and installed runtimes under
  `~/.quorum/` resolve them — so they move only in a coordinated change with
  runtime, installer, and tests updated together.
- **Repo-only:** `website/`, `brand/`, and `.github/` are not shipped in the
  npm package; `docs/` and `tests/` ship with the package.
- **One home per fact:** methodology in `SKILL.md` + `references/`; host
  specifics in `adapters/`; marketing copy in `website/lib/content.ts`;
  design sources in `brand/`; checks in `tests/verify.py`.
- **Where new things go:** new host adapter → `adapters/` (+ installer
  catalogs); new methodology deep-dive → `references/`; new template →
  `assets/`; new runtime module → `lib/skills/`; new visual → `brand/`
  (then `website/public/` or `.github/badges/`); new check → `tests/verify.py`.

- **Source of truth:** `SKILL.md` description triggers discovery; core workflow
  survives even if references are unavailable. References add depth, never
  contradict the core.
- **Progressive disclosure:** load only references the selected scope needs.
- **Thin adapters:** each adapter points to `SKILL.md` and documents the host's
  native mechanism + honest verification status. No second trigger list.
- **Companion independence:** Cloudflare Security Audit, Plannotator, Context7,
  and CodeGraph are never rewritten, silently installed, or auto-updated. They
  are used only when installed/configured; otherwise continue with built-in
  tools and never fake their use.
- **Real-test proof:** the testing pillar and re-audit count only real,
  fault-detecting tests; generic/performative tests are findings, not coverage.
- **Explicit updates:** installed skills are static snapshots with a
  `.quorum-manifest.json`; updates and rollbacks are user-run (`--status`,
  `--check-update`, `--update`, `--rollback`), never background or
  self-modifying.
- **Safety gates:** read-only Audit, approval-gated Plan, authorized Build,
  proof-based Re-audit. Scope Ledger prevents scoring excluded areas.

## Quorum Skills (Stage 1, native-first)

Native-first is the default: `skills setup` installs only the manager skill
and leaves global, project-local, and custom skills in native host discovery.
Vault storage is opt-in (`--vault`).

- **Host-agnostic core:** `lib/skills/` contains root discovery and in-place
  management (`discover.js`), the optional vault, adoption/journal,
  quarantine, backup/snapshot, catalog, deterministic search, heuristic audit,
  doctor, report, sources (local + git + native tracking), runtime ownership,
  OpenCode adapter, generic explicit-path adapter, and the complete CLI. Zero
  runtime dependencies; management is implemented once in Node (never
  duplicated in bash/PowerShell).
- **Templates:** `host/shared/` (manager skill and management rule text) and
  no plugin or subagent files; legacy Quorum plugin files are removed on install.
- **Vault:** `~/.quorum/skill-vault/` with `skills/<id>/`, `index.json`,
  `catalog.md`, `manifest.json`, `state.json`, `locks/`, `quarantine/`,
  `backups/`, `trash/`. Vault lives outside host skill scan roots. Native
  removals store backups and trash under the vault root.
- **Installed runtime:** official installers copy `bin/quorum-skills.js` to
  `~/.quorum/bin/` and modules/templates to `~/.quorum/lib/quorum-skills/`
  with an ownership manifest (marker + hashes); uninstallers remove only owned
  unmodified runtime files and keep the vault and user skills.
- **Host rule block:** shared management text rendered into a marked
  instructions block and/or owned rule file only for the generic adapter with
  explicit user-supplied paths. No undocumented host paths are guessed and no
  JSON/TOML config is rewritten.
- **Honest limits:** vaulted skills lose native `@id` invocation and are
  loaded by reading `SKILL.md`; `--keep` and `eject` are the escape hatches.
  `report` estimates are labeled rough. `audit` is heuristic, not proof.
  Only recorded live acceptance runs mark a host verified.
