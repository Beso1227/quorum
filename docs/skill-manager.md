# Quorum Skills — Skill Manager and Optional Vault

Quorum includes an offline, dependency-free skill manager CLI for agent skills
anywhere on the machine. It discovers global, project-local, and custom skill
directories and manages them in place. **Native-first** is the default: skills
stay in host discovery roots and only the `quorum-skill-manager` skill is
installed. A local vault at `~/.quorum/skill-vault/` is opt-in with `--vault`.

## Quick start

```bash
# Preview, then install the native-first manager skill for OpenCode
npx @bhany_24/quorum skills setup --agent opencode
npx @bhany_24/quorum skills setup --agent opencode --yes

# Discover and manage skills anywhere
node ~/.quorum/bin/quorum-skills.js roots
node ~/.quorum/bin/quorum-skills.js list
node ~/.quorum/bin/quorum-skills.js inspect <id|path>
node ~/.quorum/bin/quorum-skills.js search "review changes"
node ~/.quorum/bin/quorum-skills.js disable <id> --yes
node ~/.quorum/bin/quorum-skills.js enable <id> --yes
node ~/.quorum/bin/quorum-skills.js remove <id> --yes

# Optional vault storage
npx @bhany_24/quorum skills setup --agent opencode --vault --yes
```

Inside OpenCode, `@quorum` goes straight to the audit workflow (scope
selector first). For skills, MCPs, and plugins, invoke the companion
`@quorum-skill-manager` skill directly — or just ask in plain words and it
auto-loads.

## Discovery model

The manager scans roots without moving anything unless asked:

| Scope | Roots |
|---|---|
| Global | `~/.config/opencode/skills`, `~/.claude/skills`, `~/.agents/skills`, `~/.codex/skills`, `~/.gemini/skills`, `~/.config/github-copilot/skills`, `~/.cursor/skills`, `~/.windsurf/skills`, `~/.roo/skills`, `~/.cline/skills` |
| Project | The same host folders under the current directory or `--project DIR` (`.opencode/skills`, `.agents/skills`, `.claude/skills`, `.codex/skills`, `.gemini/skills`, `.github/skills`, `.cursor/skills`, `.windsurf/skills`, `.roo/skills`, `.cline/skills`) |
| Custom | Directories registered with `roots add DIR` (stored in `state.json`) or passed with `--root DIR` |

A skill is a directory containing `SKILL.md` (active) or
`SKILL.md.quorum-disabled` (disabled), or a flat `<id>.md` file in a skill
root. Each scan reports health (frontmatter presence, description, length),
duplicate IDs across roots, and skipped entries. Discovery options
`--scope global|project|custom`, `--host HOST`, and `--root DIR` filter every
command that reads native roots.

## Command surface

Mutating commands **preview by default** and change nothing without `--yes`.
Backups are taken before replace or destructive operations.

| Area | Commands |
|---|---|
| Roots | `roots`, `roots add DIR [--host H] [--label L] --yes`, `roots remove DIR --yes` |
| Inventory | `list [--scope S] [--host H] [--root DIR] [--disabled] [--native] [--vault] [--json]`, `report` |
| Inspect / search | `inspect <id\|path>`, `search "<query>" [--limit N] [--native\|--vault] [--disabled]` |
| Install | `add <local-path\|git-url> [--ref REF] [--path SUBPATH] [--skill ID] [--id ID] [--to DIR] [--keep] [--keep-dir DIR] [--dry-run] [--yes]` |
| Update | `update [id] [--check] [--yes]` |
| Enable / disable | `enable <id\|path> [--scope S] [--host H] [--root DIR] [--native\|--vault] --yes`, `disable` with the same flags |
| Remove | `remove <id\|path> [--scope S] [--host H] [--root DIR] [--native\|--vault] [--purge --confirm-purge] --yes` |
| Health / safety | `doctor`, `audit <id\|path>\|--all` (read-only heuristic scan — not proof) |
| Setup / host | `setup --agent opencode\|generic`, `host status\|install\|enable\|disable\|remove` |
| Vault | `sync [--yes] [--accept-incoming ID]`, `eject [id] --yes`, `backups`, `recover <snapshot-id> --yes` |
| Runtime | `runtime status\|install\|remove` |

### Native in-place management

- `list` prints discovered roots with counts, native skills by scope/host,
  disabled entries, vault entries, duplicates, skipped items, and quarantined
  copies. `--json` exposes the full structured payload.
- `inspect` shows metadata, origin, source, file list, health, and heuristic
  audit results for a vaulted or native skill. When an ID exists in multiple
  roots, pass a path or a `--scope`/`--host`/`--root` filter.
- `disable` renames `SKILL.md` to `SKILL.md.quorum-disabled` (or
  `<id>.md` to `<id>.md.quorum-disabled` for flat files) so host discovery
  skips it without moving the skill. `enable` reverses the rename.
- `remove` copies the skill into
  `~/.quorum/skill-vault/backups/native-files/` and moves the original to
  `~/.quorum/skill-vault/trash/`. Permanent deletion requires both
  `--purge` and `--confirm-purge` with `--yes`.
- Reserved Quorum entries (`quorum`, `quorum-skill-manager`) are reported but
  never toggled or removed.

### Add and update

- `add <local-path>` stages the skill, validates metadata, runs the heuristic
  audit, shows the preview, and installs into the vault unless `--keep` or
  `--to DIR` is given. `--to DIR` copies into a native root and records the
  source in `state.json` so `update` can refresh it.
- `add <git-url>` clones into a temporary staging directory and supports
  `--ref`, `--path`, `--skill`, and `--id`.
- `update` refreshes git-sourced vault entries and `--to`-installed native
  entries after a `--check` preview; non-git local entries report that explicit
  local updates are not supported. Vault updates take a snapshot, native
  updates take a backup under `~/.quorum/skill-vault/backups/native-files/`.

### Search

`search` runs a deterministic local index across native discovered roots and
the vault, returns up to five lines (`<id> — <name> — snippet — <path>`), and
prints `NO_MATCH` when nothing fits. It requires no model call and no network.
`--native` or `--vault` restricts the source; `--disabled` includes disabled
native entries.

### Vault mode (opt-in)

`setup --agent opencode --vault --yes` (or `sync` after opting in) adopts
global skills into `~/.quorum/skill-vault/skills/<id>/`, writes `index.json`
and `catalog.md`, and removes the originals from host scan roots after a
journaled move. Keep favorites native with `--keep` or `--keep-dir`. `eject`
moves vaulted skills back to their recorded host origins. Vaulted skills leave
host discovery paths and are loaded by reading `SKILL.md` from the vault;
native auto-invocation and `@skill-id` lookup no longer apply to them. No
plugin or always-on rule is installed.

## Safety model

- Every mutating command previews by default and requires `--yes`.
- Vault operations use a lock, journal, and snapshots (newest three kept).
- Native removals are backed up and moved to trash; permanent purge requires
  `--purge --confirm-purge`.
- `--keep` / `eject` are the escape hatches from vault storage.
- `audit` is a read-only heuristic scan and never executes scripts or follows
  links; it is not proof.
- `doctor` checks roots, duplicates, health, locks, hashes, ownership markers,
  rule blocks, and stale indexes. Host verification stays `unverified` until a
  recorded live acceptance run proves otherwise; installs never guess
  undocumented host paths.
- The runtime under `~/.quorum/bin` and `~/.quorum/lib/quorum-skills` is
  ownership-marked; uninstallers remove only owned unmodified files and keep
  the vault and user skills.

## Host adapters

OpenCode is the reference adapter: `setup --agent opencode` installs the
owned `quorum-skill-manager` skill at
`~/.config/opencode/skills/quorum-skill-manager/SKILL.md`. Other hosts use the generic explicit-path
adapter with `--skill-dir`, `--instructions-file` (marked block), and
`--rule-file` (owned file); at least one path is required and no host config
is guessed or rewritten.

## Auto-discovery: routing blocks, description repair, and the scan gate

Hosts advertise only skill name + description and leave loading to the model,
so large skill inventories are under-used: matching skills are simply never
loaded. The manager makes invocation reliable rather than hopeful:

- **Routing blocks.** `setup` and `sync` generate a deterministic routing
  section from actually-discovered skills and merge it into each detected
  host's instructions file between `quorum:skills-routing:start/end` markers.
  Global skills go to the global file, project-local skills to the project
  file (`sync --project DIR` refreshes only that project). User content outside
  the markers is preserved byte-for-byte, files are backed up before every
  write, `--dry-run` previews the diff, and a no-change re-sync is a zero diff.
  The block requires the matching skill to be the first tool call, re-scanning
  on task pivots, a `verification-before-completion` gate before any "done"
  claim, canonical picks for duplicate IDs, and a never-auto-select section
  for `disable-model-invocation: true` skills.
- **Verified host adapters.** OpenCode (`~/.config/opencode/AGENTS.md`),
  Claude Code (`~/.claude/CLAUDE.md`), Codex (`~/.codex/AGENTS.md`), Gemini CLI
  (`~/.gemini/GEMINI.md`), Cursor, Cline, Roo Code, and Copilot (project file
  only) each record their official-docs source in `lib/skills/routing.js`.
  Hosts without a verified instructions file are reported by `doctor` as
  `routing: unsupported` — paths are never guessed.
- **Description repair.** `doctor` flags descriptions with no trigger language
  (`Use when …`), over the 1,024-char host limit, or a `name` that does not
  match the directory. `doctor --fix` and `sync --fix-descriptions` apply only
  the mechanical `Use when applicable: ` prefix, preserving the original YAML
  scalar style, always with a backup snapshot and a preview first.
- **Doctor checks.** `routing.coverage` and `routing.stale` are errors when a
  routing block exists but misses discovered skills or references
  unknown/disabled ones; `instructions.missing` warns when routing is absent
  (run `sync`); `description.triggers` warns, or errors with `--strict`.
- **Unified `check`.** `quorum skills check [--json] [--no-probe]` aggregates the doctor result with an MCP inventory across host configs (OpenCode, Claude, Codex, Cursor, Gemini, Windsurf, VS Code/Cline/Roo), live stdio probes (initialize + tools/list, never tool calls), OpenCode plugin resolution, runtime/host status, and SkillSpector availability. It exits non-zero when any section has errors.
- **Install scope.** `add --scope global|project --host H` installs natively
  into that host/scope root and refreshes only that scope's routing; the
  preview names the exact destination root and instructions file. Vault adds
  state plainly that the skill is not host-discoverable until ejected.
- **SkillSpector gate.** `add` and `update` scan the staged copy with
  [SkillSpector](https://github.com/NVIDIA/SkillSpector) (`--no-llm` by
  default) before installing anything, following its README gate mapping:
  `DO_NOT_INSTALL` blocks, `CAUTION` needs explicit `--yes` confirmation after
  the findings are shown, and incomplete/failed scans hold the install. The
  JSON report is stored beside the install backup and its verdict recorded so
  `doctor` can report `scan.stale`/`scan.failed`. A missing `skillspector`
  binary fails closed with install guidance; `--skip-scan` requires `--yes`.
- **Verified installs + CLI bundles.** After copying, the manager verifies the
  installed tree hash-matches the staged copy, `SKILL.md` and its description
  are valid, and declared CLI entries exist (syntax-checked only — skill code
  is never executed by the manager). Hard failures roll back the install;
  updates restore the pre-update backup. Skills declaring CLIs (a `bin/`
  directory and/or `package.json` `bin`) get managed shims under
  `~/.quorum/bin/skills/<skill-id>/`, recorded on the skill record and listed
  in the routing block under the skill row, so the agent calls the CLI
  whenever the skill applies without needing PATH changes. `doctor` reports
  `cli.missing` when a recorded shim disappears.
- **Vercel `skills` CLI parity.** `add vercel-labs/skills@find-skills` works
  exactly as with `npx skills add`: `owner/repo@skill` and
  `owner/repo@ref --skill name` shorthand, `github:` prefixes, GitHub
  tree/blob deep links, `-g`/`-a`/`-s` aliases for `--global`/`--agent`/`--skill`,
  nested monorepo layouts (`skills/<name>/SKILL.md`), and `add --list` to
  preview a source's skills without installing. `find [query] [--owner OWNER]
  [--json]` searches skills.sh (`GET /api/search`, base overridable with
  `SKILLS_API_URL`) and prints the exact `quorum skills add owner/repo@skill`
  command per result. There is no lockfile/`skills-lock.json` restore or
  sync-from-`package.json` equivalent; tracked installs live in the vault
  manifest / `nativeSources` and update through `update`/`update --check`.

## Measured impact and reproduction

`tests/skill-bench.js` compares isolated OpenCode profiles that share the same
skill inventory. In the recorded example (`opencode/hy4-flash-free`, 180
vaulted skills, 3 runs per prompt), moving skills into the vault reduced the
always-on baseline prompt from 18,746 to 6,653 prompt tokens (-64.5%) and
loading a skill used 44,910 vs 58,889 total prompt tokens (-23.7%). Native
discovery remains the default. These are example measurements for one model
and inventory, not a claim of universal savings; see
[`tests/README.md`](../tests/README.md) and the recorded
[`docs/benchmarks/opencode-hy4-flash-free-2026-12-26.json`](benchmarks/opencode-hy4-flash-free-2026-12-26.json).

To reproduce, prepare two isolated homes with the same skills, opt the Quorum
profile into the vault, and run:

```bash
node tests/skill-bench.js \
  --native-home "$NATIVE_HOME" \
  --quorum-home "$QUORUM_HOME" \
  --opencode /path/to/opencode \
  --model opencode/hy4-flash-free \
  --repeats 3 --out skill-bench-results.json
```
