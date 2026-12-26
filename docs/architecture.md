# Architecture

One canonical methodology, many thin adapters, four independent companions.

```
Quorum/
├── SKILL.md                      # canonical entry point + self-sufficient core
├── README.md CHANGELOG.md CONTRIBUTING.md CODE_OF_CONDUCT.md SECURITY.md
├── LICENSE VERSION package.json package-lock.json
├── .editorconfig .gitattributes .gitignore
├── bin/
│   └── quorum.js                 # npx CLI wrapper (delegates to install/ scripts)
├── references/                   # 18 modular methodology files (progressive disclosure)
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
│   └── post-implementation-verification.md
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
│   └── agent-support.md          # coverage policy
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
└── .github/                      # CI, Pages, badges, issue/PR templates
    ├── workflows/                # ci.yml, publish.yml, pages.yml, badges.yml
    ├── scripts/render_badges.py
    ├── badges/                   # committed SVG/GIF/PNG visuals used by README
    ├── ISSUE_TEMPLATE/
    ├── dependabot.yml
    └── PULL_REQUEST_TEMPLATE.md
```

## Design rules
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
