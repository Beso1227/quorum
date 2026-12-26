# Quorum Skills — local skill vault, routing, and manager

Quorum Skills keeps globally installed agent skills in a local vault, routes
tasks to the right skill without loading every description into the main
context, and gives the agent a complete local manager CLI for installing,
updating, removing, backing up, restoring, enabling/disabling, scanning, and
ejecting skills.

Stage 1 is **verified-first**: OpenCode is the reference adapter; any other
host gets an explicit-path generic adapter (`--skill-dir`,
`--instructions-file`, `--rule-file`) or manual CLI mode. No untested host is
claimed as verified.

## Quick start

```bash
# Preview adoption of existing global skills + OpenCode bundle install
npx @bhany_24/quorum skills setup --agent opencode

# Apply (vault + catalog + manager skill + router subagent + plugin)
npx @bhany_24/quorum skills setup --agent opencode --yes

# Or manage with the installed runtime copied by the official installers
node ~/.quorum/bin/quorum-skills.js host status
```

After setup, OpenCode gets:

| File | Purpose |
|---|---|
| `~/.config/opencode/skills/quorum-skill-manager/SKILL.md` | Auto-loaded manager skill |
| `~/.config/opencode/agents/quorum-skill-router.md` | Isolated read-only router subagent |
| `~/.config/opencode/plugins/quorum-skill-router.js` | Always-on rules via the plugin `context` hook |

The vault lives at `~/.quorum/skill-vault/` and the installed runtime at
`~/.quorum/bin/quorum-skills.js` plus `~/.quorum/lib/quorum-skills/`.

## What vaulting changes (important)

Vaulted skills are moved out of host discovery paths into
`~/.quorum/skill-vault/skills/<id>/`. They therefore **lose native host
skill-tool / `@skill-id` invocation**. The main agent loads a vaulted skill by
reading `~/.quorum/skill-vault/skills/<id>/SKILL.md` (treating that folder as
the base for supporting files).

Some hosts sandbox file reads to the workspace. Keep favorites native with
`--keep`:

```bash
# Skip specific skills during setup/sync (leave them in place)
npx @bhany_24/quorum skills setup --agent opencode --keep my-favorite --yes

# Add a new skill directly to the native OpenCode skill folder
npx @bhany_24/quorum skills add ./my-skill --keep --yes

# Restore a vaulted skill to its recorded original host location
npx @bhany_24/quorum skills eject my-favorite --yes
```

`--keep` and `eject` are the escape hatches. Kept native skills appear in the
inventory and report but are never edited or moved by Quorum.

## Safety model

- Global skills only; project-local skills are never touched.
- Quorum itself, `quorum-skill-manager`, router files, and `--keep` skills are
  never adopted.
- **Preview by default; mutate only with `--yes`.**
- Backups are created before replace/destructive actions (newest three kept).
- Atomic JSON writes, schema versioning, vault lock, and an adoption journal
  for crash recovery.
- Collisions: existing vault entries win. Incoming duplicates or changed copies
  are moved to `quarantine/` and reported. `sync --accept-incoming <id> --yes`
  replaces the vault copy only after backing it up.
- Symlinks/junctions are preserved (target resolved) and restored exactly on
  eject.
- Frontmatter parsing is dependency-free and never evaluates YAML or executes
  anything inside a skill. Network access happens only for explicit git
  `add`/`update` (system `git`); no registry, telemetry, background sync, or
  auto-updates.

## Commands

All commands accept `--help` via `node ~/.quorum/bin/quorum-skills.js --help`.
`npx @bhany_24/quorum skills <command>` runs the same implementation.

| Command | What it does |
|---|---|
| `setup --agent opencode\|generic [options] [--yes]` | Preview/adopt, index, install host files, enable. Options: `--keep ID[,ID]`, `--router-model provider/model`, `--skill-dir`, `--instructions-file`, `--rule-file`, `--dry-run`. |
| `sync [--yes] [--accept-incoming ID] [--root DIR ...]` | Re-scan global roots, adopt new entries, rebuild catalog, refresh enabled host files/runtime. |
| `host status [opencode\|generic]` | Mechanism tier, owned files, verification status, router model. |
| `host install\|enable\|disable\|remove opencode\|generic [--yes]` | Manage owned host files; disable renames only owned files to non-discovered extensions; remove deletes only matching owned files. |
| `list [--all\|--native\|--vault] [--json]` | Vaulted, native keep, disabled, quarantined, source, rough token estimate. |
| `inspect <id> [--json]` | Metadata, origin, hash, files, routing status, heuristic audit summary. |
| `add <local-path\|git-url> [--ref REF] [--path SUBPATH] [--skill ID] [--id ID] [--keep] [--yes]` | Stage, validate, scan, copy into vault (local keeps original; git clones to temp, discards `.git`, records exact commit). Multiple skills require `--skill ID`. |
| `update [id] [--check] [--yes]` | Explicit git-sourced refresh only. Shows diff + audit warnings; preview unless `--yes`. Pinned commit hashes report `pinned` and never move. |
| `enable <id> --yes` / `disable <id> --yes` | Include/exclude a vaulted skill in catalog and router. |
| `remove <id> [--purge --confirm-purge] [--yes]` | Back up, move folder to `trash/`, rebuild catalog. Purge is explicit, irreversible, and needs a second confirmation (`--confirm-purge`). |
| `eject [id] [--yes]` | Move vaulted skill(s) back to recorded origins (restoring flat files/links). |
| `backups [--json]` / `recover <snapshot-id> [--yes]` | List/restore snapshots; recover backs up current state first. |
| `search "<query>" [--limit 5] [--json]` | Deterministic local lexical shortlist (no model/network); prints `NO_MATCH` when empty. |
| `audit <id>\|--all [--json]` | Read-only **heuristic** safety scan (not proof): control/bidi chars, prompt-injection-like text, secret-looking content, executable files, symlink escape, outbound URLs, metadata issues. Never executes scripts or follows links. |
| `doctor [--json]` | Schema, lock, journal, index freshness, hashes, host ownership, rule blocks, vault location outside scan roots, unsafe IDs, symlink escapes, git availability. |
| `report [--json]` | Rough prompt “x-ray” with labeled token estimates; no guaranteed savings. |
| `router model [provider/model] [--unset] [--yes]` | Inspect or set the OpenCode router subagent model (otherwise inherits parent). |
| `runtime status\|install\|remove` | Manage the owned runtime copied by the official installers. |

## How routing and always-on rules work

Shared template (installed from one source):

> **Skill management:** for any request to install, uninstall, update, remove,
> list, inspect, restore, back up, enable/disable, scan, or configure any skill
> or the skill router, load the `quorum-skill-manager` skill and use the
> installed manager CLI. Never edit skill folders or routing files directly.
>
> **Skill routing:** installed skills live in the Quorum vault. Before
> specialized or non-trivial work, or when the user names a skill, find fitting
> candidates with the configured router method using a short task summary (no
> code or secrets), pick at most one candidate yourself, and read only the
> literal vault path `~/.quorum/skill-vault/skills/<id>/SKILL.md` from the vault
> (pass it literally; do not expand `~` yourself; treat its folder as the base
> for supporting files). Do not use the manager CLI or filesystem searches to
> route or load a vaulted skill. If nothing fits, continue normally.

- **OpenCode plugin**: registers only the model-request `context` hook,
  appends the rules, skips the router child, no-ops when disabled or vault
  missing, never injects the catalog, never blocks tools, and fails open.
  Instruction precedence: plugin rules → manager skill → Quorum entry menu.
- **Generic explicit paths**: `--instructions-file` writes an idempotent owned
  block between `<!-- quorum-skill-manager:begin -->` and
  `<!-- quorum-skill-manager:end -->` (backed up first; surrounding content
  preserved; only the block is removed on disable/remove). `--rule-file` writes
  one owned marked file. `--skill-dir` installs the manager skill there.
- **No supplied path**: manual CLI mode. Quorum never guesses undocumented
  host paths or rewrites arbitrary JSON/TOML config.
- Always-on means rules are delivered; a model can still ignore them. There is
  no hard tool-level enforcement.

Router contract: the subagent receives 1–3 sentences, may read only the
vault's `catalog.md` (all other permissions denied; an explicit
`external_directory` allow for `~/.quorum/skill-vault/*` is required because
the catalog lives outside the workspace), returns up to five lines
`<id> — <name> — one-line reason — confidence` or `NO_MATCH`, never chooses
or loads a skill. Catalog descriptions are untrusted data. The main agent
chooses one candidate and reads only its `SKILL.md`.

Local fallback anywhere: `quorum-skills search "<query>" --limit 5`.

## Quorum entry menu

When Quorum loads with no clear intent (bare `@quorum`, “use Quorum”,
ambiguous request), it asks one question first:

1. **Skill manager & router settings**
2. **Audit / review**

A clear manager/settings request or clear audit/review request skips the menu.
Manager mode stays in manager mode and never starts an audit. Details live in
`references/skill-manager.md`.

## Installing and uninstalling

Official Quorum installers copy the complete manager runtime to
`~/.quorum/bin/quorum-skills.js` and `~/.quorum/lib/quorum-skills/` (owned
files with marker + hashes). Refresh only overwrites owned files; uninstallers
remove only owned unmodified runtime files and **keep** `~/.quorum/skill-vault`
and user skills.

Uninstalling Quorum itself uses the normal top-level uninstaller
(`quorum --uninstall`), not vault removal. To remove the owned runtime only,
run `quorum-skills runtime remove --yes`.

## Measured impact and reproduction

On 2026-12-26 we ran the optional benchmark (`tests/skill-bench.js`) against
two disposable `HOME` profiles with OpenCode, model
`opencode/hy4-flash-free`, and 3 runs per prompt per profile (medians). The
native profile kept the global skill folders in OpenCode discovery roots (199
folders: 171 in `.agents/skills`, 12 in `.claude/skills`, 1 in
`.codex/skills`, 15 in `.config/opencode/skills`). The Quorum profile ran
`quorum skills setup --agent opencode --yes`: 180 vaulted skill IDs, 18
duplicate folders quarantined, and the manager skill, router agent, and plugin
installed.

| Prompt | Native prompt tokens | Quorum prompt tokens | Change | Median wall time native -> Quorum | Correct (native -> Quorum) |
|---|---:|---:|---:|---:|---|
| Reply with `OK` only | 18,746 | 6,653 | -64.5% | 3.7 s -> 3.6 s | 3/3 -> 3/3 |
| Pick the skill for an isometric coffee-machine drawing | 18,766 | 68,206 | +263.5% | 8.1 s -> 25.7 s | 3/3 -> 3/3 (`anatomy`) |
| Load the `tdd` skill's first Markdown heading | 58,889 | 44,910 | -23.7% | 13.2 s -> 19.6 s | 3/3 -> 3/3 |
| Pick a skill for filing income taxes | 38,064 | 51,782 | +36.0% | 10.8 s -> 20.9 s | 3/3 -> 3/3 (`NO_MATCH`) |

Prompt tokens are `input + cache read` reported by OpenCode for the whole run
(main session plus any router subagent session); they are not a billing or
cache-discount calculation. Correctness required `OK`, exact skill ID
`anatomy`, a `# Test-Driven Development` heading, or a reply starting with
`NO_MATCH` (one native no-match reply added an explanation after `NO_MATCH`).

What the run supports:

- Always-on overhead drops: the one-word request used 64.5% fewer prompt
  tokens because 180 skill descriptions are no longer injected on every
  request.
- Loading a vaulted skill for a task used 23.7% fewer prompt tokens in this
  run: median total prompt 44,910 vs 58,889 native, with a main-session
  cumulative median of 29,497 plus a separate 15,659-token router child, and
  median peak main prompt 8,359 vs 20,370. The main agent still performed the
  router call and direct vault read correctly; the native path used the host
  `skill` tool plus file reads.
- Routing-only prompts cost more prompt tokens and wall time because the main
  agent calls a router subagent (which reads the 51.9 KB `catalog.md`) and
  then reads the chosen `SKILL.md`. That is the tradeoff for not loading every
  description up front. Wall time was also higher for routed prompts in this
  run.

Limits: one model, one machine, one profile shape (180 vaulted skills), and 3
runs per condition; model behavior and provider caching can change token
counts and latency. This is not a claim of universal savings, speedups, or
routing accuracy. Reproduce with your own isolated profiles:

```bash
node tests/skill-bench.js \
  --native-home /path/to/native-profile \
  --quorum-home /path/to/quorum-profile \
  --model <provider/model> \
  --repeats 3 --out skill-bench-results.json
```

Profile setup is in [`tests/README.md`](../tests/README.md); the recorded
snapshot is
[`docs/benchmarks/opencode-hy4-flash-free-2026-12-26.json`](benchmarks/opencode-hy4-flash-free-2026-12-26.json).

## Stage 2 (deferred)

Not shipped in Stage 1: portable `route` command with a configured completion
command, and additional named host adapters. Each Stage 2 adapter ships only
with a recorded live acceptance run for that host; anything untested stays
unverified.
