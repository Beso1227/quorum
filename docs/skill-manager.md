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

Inside OpenCode, `@quorum` offers:

1. Skill manager & settings
2. Audit / review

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
