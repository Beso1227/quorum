# Architecture

One canonical methodology, many thin adapters, two independent companions.

```
Quorum/
├── SKILL.md                      # Canonical entry point + self-sufficient core
├── README.md LICENSE VERSION CHANGELOG.md
├── references/                   # Modular methodology (progressive disclosure)
│   ├── automatic-invocation.md   # discovery config per host
│   ├── audit-selection.md        # mandatory scope selector + ledger
│   ├── project-discovery.md      # dynamic repo/stack mapping
│   ├── whole-product-inspection.md
│   ├── engineering-assessments.md# six pillars + 12-section report
│   ├── ui-ux.md
│   ├── seo-aeo-geo.md
│   ├── software-maintenance.md   # update engine, 3 modes
│   ├── security.md               # native fallback + coordination
│   ├── specialist-roles.md       # review board
│   ├── subagent-orchestration.md
│   ├── evidence-verification.md
│   ├── planning.md               # Stage 2
│   ├── implementation.md         # Stage 3
│   ├── persistent-memory.md
│   ├── traceability.md           # Q-F/P/T/U/V/R IDs
│   └── post-implementation-verification.md
├── adapters/                     # 33 named host mappings + generic fallback (34 files)
│   ├── opencode, codex, claude-code, cursor, windsurf, gemini-cli,
│   │   github-copilot, cline, roo-code
│   ├── aider, continue, sourcegraph-cody, tabnine, amazon-q, jetbrains-junie,
│   │   kiro, trae, qwen-code, augment-code, openhands, devin, goose, zed,
│   │   void, kilo-code, crush, amp, droid, replit, antigravity, codebuddy,
│   │   iflow-cli, codebuff
│   └── generic.md (any future agent) + docs/agent-support.md (policy)
├── integrations/                 # Independent companions (adapters around them)
│   ├── cloudflare-security-audit.md
│   └── plannotator.md
├── assets/                       # Selector + ledger/finding/report/plan templates
├── config/
│   ├── agents/openai.yaml        # Codex implicit invocation
│   └── invocation-tests.yaml     # representative prompts
├── install/                      # Cross-OS installers/uninstallers (bash + PowerShell 5.1/7)
├── tests/                        # Static verifier + invocation prompts
└── docs/                         # Compatibility matrix, installation, architecture
```

## Design rules
- **Source of truth:** `SKILL.md` description triggers discovery; core workflow
  survives even if references are unavailable. References add depth, never
  contradict the core.
- **Progressive disclosure:** load only references the selected scope needs.
- **Thin adapters:** each adapter points to `SKILL.md` and documents the host's
  native mechanism + honest verification status. No second trigger list.
- **Companion independence:** Cloudflare Security Audit and Plannotator are
  never rewritten, silently installed, or auto-updated.
- **Explicit updates:** installed skills are static snapshots with a
  `.quorum-manifest.json`; updates and rollbacks are user-run (`--status`,
  `--check-update`, `--update`, `--rollback`), never background or
  self-modifying.
- **Safety gates:** read-only Audit, approval-gated Plan, authorized Build,
  proof-based Re-audit. Scope Ledger prevents scoring excluded areas.
