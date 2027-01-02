# Quorum

<p align="center">
  <img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/banner.gif" alt="Quorum — Universal AI Engineering Review Board" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/Beso1227/quorum/actions/workflows/ci.yml"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/ci.svg?v=4.5.2" alt="CI status" /></a>
  <a href="https://github.com/Beso1227/quorum/actions/workflows/github-code-scanning/codeql"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/codeql.svg?v=4.5.2" alt="CodeQL status" /></a>
  <a href="https://github.com/Beso1227/quorum/releases"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/release.svg?v=4.5.2" alt="Latest release" /></a>
  <a href="LICENSE"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/license.svg" alt="License: MIT" /></a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@bhany_24/quorum" title="View weekly npm downloads"><img src="https://beso1227.github.io/quorum/badges/downloads.svg" alt="npm weekly downloads" /></a>
  <a href="package.json"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/node.svg" alt="Node.js 22 or newer" /></a>
</p>

<p align="center">
  <a href="docs/installation.md"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/platforms.svg" alt="Windows, macOS, Linux" /></a>
  <a href="docs/agent-support.md"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/agents.svg" alt="34 agents supported" /></a>
  <a href="#how-it-works"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/stages.svg" alt="3 gated stages" /></a>
</p>

<p align="center">
  <a href="docs/installation.md"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/docs.svg" alt="Documentation complete" /></a>
  <a href="CONTRIBUTING.md"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/prs.svg" alt="PRs welcome" /></a>
  <a href="https://github.com/Beso1227/quorum/graphs/contributors"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/contributors.svg?v=4.5.2" alt="Contributors" /></a>
</p>

<p align="center">
  <a href="https://github.com/Beso1227/quorum/stargazers"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/stars.svg?v=4.5.2" alt="GitHub stars" /></a>
  <a href="https://github.com/Beso1227/quorum/forks"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/forks.svg?v=4.5.2" alt="GitHub forks" /></a>
  <a href="https://github.com/Beso1227/quorum/issues"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/issues.svg?v=4.5.2" alt="Open issues" /></a>
  <a href="https://github.com/Beso1227/quorum/commits/main"><img src="https://raw.githubusercontent.com/Beso1227/quorum/main/.github/badges/commit.svg?v=4.5.2" alt="Last commit" /></a>
</p>

**Quorum — the first essential skill to install to unlock your agent's
full potential.**

One install turns any coding agent (OpenCode, Claude Code, Codex, Cursor,
Gemini CLI, Copilot, and 30+ more) into a complete engineering
organization: a **professional skill manager** that makes your installed
skills auto-recall on every relevant task, installs new skills through a
security gate with hash-verified copies and CLI shims, finds skills on
skills.sh, and health-checks skills, MCPs, and plugins — plus a
**universal engineering review board** that understands any software
project, assembles specialist reviewers, verifies findings with real
evidence, scores engineering maturity honestly, detects outdated
technology, plans improvements, waits for explicit authorization,
implements approved work, and proves the result with a re-audit. Zero
dependencies, native-first by default.

> **Status - v4.5.2**
> Source: [github.com/Beso1227/quorum](https://github.com/Beso1227/quorum)
> (public, MIT). Install method: `npx @bhany_24/quorum` (published on npm) —
> or install from GitHub with `npx --yes --allow-git=all github:Beso1227/quorum`
> (or `npx .` from a clone).
> Verification: **all static checks pass** (`python tests/verify.py`) and CodeQL
> code scanning is enabled. Host-level automatic activation has not been tested
> and is recorded as unverified in the
> [compatibility matrix](docs/compatibility-matrix.md).

> **Actively maintained — new features land regularly.** Quorum ships
> frequently, and every release adds capabilities (the 4.4.x line alone added
> auto-recall routing, a SkillSpector install gate, verified installs with CLI
> shims, competing-skill discovery via `find`, and a unified health `check`).
> **Tell your agent to run `quorum-update`** — or just say “check for Quorum
> updates” — any time, and it will compare your installed versions against npm
> and update you to the latest in seconds. Staying current is one sentence.

## Highlights

**Why install Quorum?** Your coding agent is fast — Quorum makes it careful.
You control every audit's scope, every finding carries cited evidence, nothing
changes without your approval, and approved fixes are re-audited before anyone
calls them done. One install, any stack, any of 33+ agents — and your skills
actually fire on every relevant task instead of sitting unused.

**If Quorum helped you, please star the repo on GitHub** — it takes a second and helps other developers discover it: [github.com/Beso1227/quorum](https://github.com/Beso1227/quorum).

- **Skills that actually fire, automatically** — agents only *advertise*
  skills; loading them is the model's choice, so installed skills routinely
  go unused. Quorum's generated routing blocks (global + project scope,
  per-host verified adapters) make the agent load the matching skill first —
  including Superpowers-style process skills — while honoring
  `disable-model-invocation` skills as never-auto-select.
- **Safe, verified installs** — every `add`/`update` is SkillSpector-scanned
  before install (deny-tier blocks, missing scanner fails closed), then
  hash-verified after install with rollback on failure. Skills that ship a
  CLI get managed shims installed and listed in routing, so the agent calls
  them like MCP tools.
- **Find skills like Vercel's CLI** — `find [query] [--owner]` searches
  skills.sh and prints ready-to-run install commands; `add owner/repo@skill`
  shorthand, `--list` previews, and nested monorepo layouts all work.
- **One health check for everything** — `quorum skills check` reports skills
  (doctor), MCP registrations across hosts with live probes, OpenCode
  plugins, runtime, and scanner availability in a single verdict.
- **Universal project compatibility** — web, SaaS, desktop (Win32/.NET/WPF/
  WinUI/Qt/GTK/Swift), mobile, games, libraries, compilers, firmware, embedded,
  ML/AI agents, data, blockchain, databases, infra/DevOps, monorepos, polyglot,
  legacy, research, and unknown future categories. Requirements are discovered
  dynamically; irrelevant expectations are never imposed.
- **Automatic invocation** — a discovery-optimized `description` makes the
  skill model-invoked on hosts supporting implicit activation. See
  [Automatic invocation](#automatic-invocation) and the
  [compatibility matrix](docs/compatibility-matrix.md).
- **User-controlled scope** — every new audit opens the predefined compact
  selector: Full Project Audit vs specific areas, then one multi-select of the
  eight categories, then a required choice: all subareas of the selected
  categories or exact subareas. Full Project Audit is an
  option, never the default. Excluded areas are never scored as zero. A Scope
  Ledger tracks exactly what was requested.
- **Whole-product review** — product, UI/UX, frontend, backend, databases, APIs,
  security, infrastructure, performance, docs, privacy, licensing, discoverability.
- **Discoverability** — SEO, AEO, GEO, voice/AI-agent discoverability, ASO, CRO,
  with no fabricated rankings or metrics.
- **Software maintenance engine** — detects outdated dependencies, packages,
  frameworks, SDKs, runtimes, tools, agent skills, plugins, MCP servers, CI
  actions, containers, and deprecated/EOL tech. Distinguishes latest available
  from latest compatible; read-only audit, planned, and approved build modes.
- **Specialist review board** — Principal Engineer plus relevant specialists
  (architect, security, senior engineer, QA/reliability, performance, infra,
  UI/UX, product, SEO, maintenance, independent critic). Real subagents when
  the host supports them; sequential reviews otherwise — never faked.
- **Evidence and honest scoring** — six engineering pillars scored 0–10 with
  citations; separate product/UI/discoverability/update/security/platform/
  operational verdicts. No finding without evidence.
- **Real-test auditing** — scans for generic, self-fulfilling, assertion-free,
  skipped, or always-passing tests and treats them as missing coverage.
  Scorecard reports real vs performative tests, CI enforcement, and
  mutation/revert spot-checks. Build stages write real tests (red-before-green
  where practical).
- **Companions** — official Cloudflare Security Audit for deep security work,
  Plannotator for visual plan/code-diff review, Context7 for current library
  documentation, and CodeGraph for local indexed code exploration. All
  independent and optional.
- **Traceability and proof** — stable `Q-F/P/T/U/V/R` IDs, status lifecycle,
  and a mandatory before/after re-audit. Code changed is not proof a bug is fixed.
- **Persistent knowledge** — with consent, stores architecture, stack, findings,
  scores, plans, update history, and verification — never secrets or full sources.

## Quick start

```bash
npx @bhany_24/quorum --global --agent opencode --yes
```

Then, inside your agent (no commands to memorize — just ask):

- **“Set up auto-recall for all my skills”** — installs the manager skill and
  writes routing blocks so matching skills load automatically from then on.
- **“Find me a skill for pull-request reviews”** — searches skills.sh,
  presents choices, installs your pick through the security gate.
- **“Check everything”** — one health report over skills, MCPs, plugins,
  runtime, and scanner.
- **“@quorum-update”** — fast check whether you're on the latest Quorum;
  updates via npm when you're behind. (New features land regularly —
  re-running this is how you get them.)

## How it works

```mermaid
flowchart LR
    U(["User request"]) --> T{"Matches skill?"}
    T -- "No" --> N["Normal agent work"]
    T -- "Yes" --> G{"Scope specified?"}
    G -- "No" --> S["Compact scope selector<br/>full audit or multi-select 8 categories"]
    G -- "Yes" --> L
    S --> L["Scope Ledger"]
    L --> A["Stage 1 · Audit (read-only)<br/>evidence, Q IDs, 6-pillar scores,<br/>12-section report"]
    A --> Q1{"Plan?"}
    Q1 -- "No" --> E1(["Report delivered"])
    Q1 -- "Yes" --> P["Stage 2 · Plan (read-only)<br/>task-level plan via Plannotator<br/>or Markdown fallback"]
    P --> Q2{"Build approved?"}
    Q2 -- "No" --> E2(["Plan delivered"])
    Q2 -- "Yes" --> B["Stage 3 · Build<br/>implement, real tests, self-review"]
    B --> R["Re-audit + rescore"] --> Q3{"Persist?"}
    Q3 -- "No" --> E3(["Done"])
    Q3 -- "Yes" --> M["Store knowledge (no secrets)"] --> E3
```

Three gated stages:

1. **Stage 1 — Audit** (default): read-only. No installs, updates, or refactors.
   Ends with the 12-section report and an offer to plan.
2. **Stage 2 — Plan** (after approval): task-level implementation/update plan
   with dependencies, risks, acceptance criteria, tests, and rollback. No
   project changes.
3. **Stage 3 — Build** (after explicit authorization): approved changes only,
   real tests (red-before-green where practical), verification, self-review,
   and deviation reporting. Then a mandatory re-audit that also checks tests
   would fail on revert/mutation.

Loading the skill does **not** start an audit and does **not** authorize changes.

## Automatic invocation

The canonical [SKILL.md](SKILL.md) `description` carries the trigger branches:
complex/multi-file changes, architecture, refactoring, security, UI/UX,
dependency/skill/plugin updates, SEO/AEO/GEO, cross-platform/infra work, whole
project audits, planning, and verified re-audits — with explicit do-not-trigger
branches for trivial edits and non-engineering questions.

- OpenCode: keep the description loaded; do not disable autoinvoke.
- Codex: [config/agents/openai.yaml](config/agents/openai.yaml) sets
  `allow_implicit_invocation: true`.
- Claude Code: description-based model invocation; no
  `disable-model-invocation`.
- Other agents: thin adapters in [adapters/](adapters/) use each host's
  documented mechanism; where implicit activation is unsupported, activation is
  honestly labeled recommendation-based or manual. Broad coverage includes
  Aider, Continue, Cody, Tabnine, Amazon Q, Junie, Kiro, Trae, Qwen Code,
  Augment, OpenHands, Devin, Goose, Zed, Void, Kilo Code, Crush, Amp, Droid,
  Replit, Antigravity, CodeBuddy, iFlow and CodeBuff, plus a
  [generic adapter](adapters/generic.md) for any future agent. See
  [agent support policy](docs/agent-support.md).

Hosts differ. See [docs/compatibility-matrix.md](docs/compatibility-matrix.md)
for verified vs unverified status. Never claim automatic activation without a
test.

## Repository structure

```
Quorum/
├── SKILL.md              # canonical entry point + self-sufficient core workflow
├── package.json          # npm package definition (delivery vehicle)
├── bin/                  # npx CLI wrappers (quorum, quorum-skills)
├── lib/skills/           # skills manager runtime (zero dependencies)
├── host/shared/          # shared host templates (manager-skill, quorum-update, rules)
├── references/           # 19 modular methodology files
├── adapters/             # 33 named host adapters + generic fallback (34 files)
├── integrations/         # Cloudflare Security Audit, Plannotator, Context7, CodeGraph
├── assets/               # audit selector + scope/report/plan templates
├── config/agents/        # Codex agent metadata (openai.yaml)
├── install/              # cross-OS installers/uninstallers: bash + PowerShell 5.1/7
├── tests/                # static verifier + invocation prompts
├── docs/                 # architecture, installation, compatibility, agent policy, skill manager
├── brand/                # design source for marks, banner, social/OG assets (not shipped)
├── website/              # Next.js static marketing site and FAQ (not shipped)
├── .githooks/            # tracked pre-push guard for protected main
└── .github/              # CI, Pages, badge renderer, and repository templates
```

Full layout: [docs/architecture.md](docs/architecture.md).

## Installation

`npx` is the single supported install method. It needs Node.js 22+ and network
access to GitHub (and, for the published package, the npm registry). Nothing is
installed permanently. It works on **Windows, macOS, and Linux** (plus any other OS with
Node.js 22+ and bash or PowerShell 7): the CLI picks PowerShell on Windows and
bash on macOS/Linux, with the other shell as fallback. See
[platform notes](docs/installation.md#platforms-and-shells).

### Easiest option — let your agent install it

Copy this prompt into your coding agent (OpenCode, Codex, Claude Code, Cursor,
Cline, Roo Code, Aider, Kiro, or any other):

```text
Install this: npx @bhany_24/quorum.
```

```bash
# From npm:
npx @bhany_24/quorum                                # interactive
npx @bhany_24/quorum --local --agent opencode --companions none --yes
npx @bhany_24/quorum@latest --update --global --agent opencode --yes

# Straight from GitHub:
npx --yes --allow-git=all github:Beso1227/quorum                     # interactive
npx --yes --allow-git=all github:Beso1227/quorum --local --agent opencode --companions none --yes

# From a clone:
npx .                                              # interactive
npx . --local --agent opencode --companions none --yes

# Via skills.sh (skill only, into the current project):
npx skills add Beso1227/quorum
```

The skills.sh command installs just the skill files into the current project
([listing](https://www.skills.sh/beso1227/quorum/quorum)); the Quorum installer
above additionally sets up auto-recall routing, the skills-manager runtime,
and optional companions.

Options (all optional; missing values are asked interactively):

| Option | Meaning |
|---|---|
| `--local` | Install into the current project only |
| `--global` | Install into the global user location |
| `--agent NAME` | Any of 33 named agents (e.g. `opencode`, `codex`, `claude-code`, `cursor`, `kiro`, `aider`) or any other CLI agent id (lowercase letters, digits, `.`, `_`, `-`) via the generic fallback |
| `--dest PATH` | Custom install directory for any CLI agent (requires `--agent NAME`; overrides the computed destination) |
| `--all` | Install into all detected supported agents |
| `--project PATH` | Project directory for local installs (default: cwd) |
| `--companions LIST` | `plannotator`, `cloudflare`, `context7`, `codegraph`, `both` (Plannotator + Cloudflare), `all` (all four), `none`, `existing` (detect global/local installs and reuse them), or a comma-separated list of companion ids |
| `--yes` | Non-interactive: accept detected defaults |
| `--update` | Back up, then reinstall from the package (keeps the last 3 backups) |
| `--status` | Show installed copies (version, agent, path) and latest available version |
| `--check-update` | Compare installed vs latest available; exit `10` if an update is available |
| `--rollback` | Restore the most recent backup for the selected agent(s) |
| `--offline` | With `--status`/`--check-update`: skip the latest-version check |
| `--uninstall` | Remove Quorum-owned installation files |
| `--help`, `--version` | Show help or CLI package version |

Installers preview exact paths, back up on update, require confirmation, and
never overwrite unrelated config. Companion choices are optional and use each
companion's official documented integration — nothing is downloaded or executed
silently. Uninstall example:

```bash
npx @bhany_24/quorum --uninstall --local --agent opencode --yes
```

### Updating

Installed copies are static snapshots. Quorum never updates itself in
the background and never modifies the installed skill while it runs. Each
install writes `.quorum-manifest.json` (version, scope, agent, timestamp, origin).

The latest available version is read from the repository's `VERSION` on `main`
(`raw.githubusercontent.com/Beso1227/quorum/main/VERSION`). The npm registry
is only consulted as a fallback for `@bhany_24/quorum`, and only when its
`repository.url` belongs to `Beso1227/quorum`. You can also install or update
from GitHub with `npx --yes --allow-git=all github:Beso1227/quorum` (or
`npx .` from a clone).

Reinstalls move the old copy into `~/.quorum/backups/<key>/<timestamp>`
(outside agent skill directories, so hosts never discover backups), copy the
new version, and keep the 3 most recent backups per install path.

```bash
npx @bhany_24/quorum --status                          # installed + latest available
npx @bhany_24/quorum --check-update                    # exit 10 if update available
npx @bhany_24/quorum --update --global --all --yes
npx @bhany_24/quorum --update --global --agent opencode --yes
npx @bhany_24/quorum --rollback --global --agent opencode --yes
```

Companions (Cloudflare Security Audit, Plannotator, Context7, CodeGraph) are
**not** updated by this system; update them through their own official
mechanisms after reviewing upstream changes. Details and release flow:
[docs/installation.md](docs/installation.md#updating).

Details: [docs/installation.md](docs/installation.md).

## Companion integrations

### Cloudflare Security Audit
Official independent security specialist:
https://github.com/cloudflare/security-audit-skill
(skill id `security-audit`). Quorum decides scope and coordinates;
Cloudflare performs deep security investigation under its own current workflow,
sandboxing, approval, classification, and verification rules. Its source, MIT
license, and update mechanism are preserved. Never faked, weakened, or
duplicated. See [integrations/cloudflare-security-audit.md](integrations/cloudflare-security-audit.md).

### Plannotator
Visual plan and code-diff review: https://plannotator.ai/ —
docs https://docs.plannotator.ai/. Used when supported; Markdown fallback
otherwise; never blocks the workflow and never silently installed. See
[integrations/plannotator.md](integrations/plannotator.md).

### Context7
Optional MCP/CLI documentation companion:
https://github.com/upstash/context7 (site: https://context7.com/). Supplies
current library and framework documentation so plans and code avoid stale
APIs. Never silently installed or configured; API keys stay in the user's own
config. See [integrations/context7.md](integrations/context7.md).

### CodeGraph
Optional local code-intelligence companion:
https://github.com/colbymchenry/codegraph. Explores repositories indexed with
`.codegraph/` via MCP or the `codegraph` CLI, providing symbol/call-path/blast-
radius context before grep/read. Indexing is the user's decision and is never
run silently. See [integrations/codegraph.md](integrations/codegraph.md).

## Skill manager and vault

Quorum includes an offline local skill manager CLI (Stage 1, verified-first),
**native-first by default**: global, project-local, and custom skill roots are
discovered and managed in place, skills stay in host discovery, and only the
`quorum-skill-manager` skill is installed. The vault at
`~/.quorum/skill-vault/` is opt-in with `--vault`.

```bash
# Preview, then apply native-first setup (manager skill only)
npx @bhany_24/quorum skills setup --agent opencode
npx @bhany_24/quorum skills setup --agent opencode --yes

# Pro skill manager: discover and manage skills anywhere in place
node ~/.quorum/bin/quorum-skills.js roots
node ~/.quorum/bin/quorum-skills.js list
node ~/.quorum/bin/quorum-skills.js inspect <id|path>
node ~/.quorum/bin/quorum-skills.js search "review changes"
node ~/.quorum/bin/quorum-skills.js disable <id> --yes
node ~/.quorum/bin/quorum-skills.js enable <id> --yes

# Opt in to vault storage
npx @bhany_24/quorum skills setup --agent opencode --vault --yes
```

```bash
# Day-to-day management (preview by default; add --yes to mutate)
node ~/.quorum/bin/quorum-skills.js add ./my-skill --to ~/.config/opencode/skills
node ~/.quorum/bin/quorum-skills.js update --check
node ~/.quorum/bin/quorum-skills.js remove old-skill --yes
```

### Why skills don't fire by themselves

Most hosts only *advertise* skill name + description; loading a skill is the
model's discretionary tool call, and there is no runtime auto-picker. With
100+ installed skills the model routinely skips obviously-matching ones,
especially when descriptions have no "Use when …" trigger language. Quorum
fixes this deterministically instead of relying on model discretion:
`setup`/`sync` write a generated routing block (first-tool-call rule,
re-scan on task pivots, completion gate, canonical picks for duplicates,
never-auto-select list for `disable-model-invocation` skills) into each
detected host's instructions file — global skills to the global file,
project skills to the project file — repair weak descriptions mechanically
with backups (`doctor --fix`, `sync --fix-descriptions`), and gate every
install behind a SkillSpector scan that fails closed when the scanner is
missing. `doctor` then errors when routing coverage goes stale. See
[`docs/skill-manager.md`](docs/skill-manager.md#auto-discovery-routing-blocks-description-repair-and-the-scan-gate).

Vaulted skills leave host discovery paths and are loaded by reading
`~/.quorum/skill-vault/skills/<id>/SKILL.md`; keep favorites native with
`--keep` or restore them with `eject`. OpenCode is the reference adapter;
other hosts use explicit `--skill-dir`, `--instructions-file`, and
`--rule-file` paths.

Full guide: [`docs/skill-manager.md`](docs/skill-manager.md).

## Verification

```bash
python tests/verify.py          # static verifier; exit 0 on success
npm pack --dry-run              # inspect the published file list
```

Then run host-specific invocation tests from [tests/README.md](tests/README.md)
and record real results in the compatibility matrix. Static checks passing does
not mean host discovery was tested — see the honesty note there.

## Security and limitations

- Audits and planning are strictly read-only; implementation and updates need
  explicit authorization.
- Target repositories are treated as untrusted. Intensive security testing
  requires an OS-enforced sandbox; without it, execution-dependent findings are
  labeled as requiring validation, never claimed as reproduced.
- No secrets are stored or printed; package inventories are not sent to third
  parties without explanation and approval where required.
- No fabricated files, vulnerabilities, versions, rankings, metrics, or tests.
- Companion support and implicit invocation vary by host and version; the
  compatibility matrix is authoritative and records unverified states honestly.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development and release
checklist, [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community expectations,
and [SECURITY.md](SECURITY.md) for private vulnerability reporting. Issues and
feature requests use the templates under `.github/ISSUE_TEMPLATE/`.

## License

**MIT License** — free for everyone to use, modify, distribute, and sell. See
[LICENSE](LICENSE). Copyright (c) 2026 Basem Hany (Beso1227).

Version: see [VERSION](VERSION). Changes: [CHANGELOG.md](CHANGELOG.md).
