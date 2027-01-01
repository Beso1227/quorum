# Skill Manager Entry and Reference

Load this reference only in **manager mode** or when configuring skill
management. It does not change the audit methodology.

## Entry contract

Precedence is fixed: host rule block (when installed) → `quorum-skill-manager`
skill → Quorum skill.

- A clear manager/settings request goes straight to manager mode. The
  dedicated `quorum-skill-manager` skill is the entry point for it; the
  Quorum entry never asks a mode question.
- A clear audit/review/assessment/implementation request continues the core
  Quorum workflow (including the scope selector for audits).
- Bare `@quorum`, "use Quorum", or an ambiguous request continues the core
  Quorum workflow directly — never ask an entry question.
- Use the host's structured question tool when documented; otherwise show a
  numbered text menu. Cancellation stops cleanly. Never ask twice.
- Manager mode never starts an audit.

## Manager mode

Load only this reference plus the installed `quorum-skill-manager` skill when
available. Ask one compact action question — Never dump CLI help:

1. Overview / status
2. Set up / adopt existing skills
3. Add / update / remove a skill
4. Host settings
5. Health / safety (`doctor`, `audit`)
6. Backups / eject

Then follow the manager workflow:

- Run the installed manager with `node <home>/.quorum/bin/quorum-skills.js ...`
  (or `npx @bhany_24/quorum skills ...`).
- If that bin file is missing, offer the documented install command
  `npx @bhany_24/quorum skills setup --agent opencode --yes` instead of
  pretending it ran. This default install is native-first: only the
  `quorum-skill-manager` skill is installed, and skills stay in their local,
  global, and custom roots.
- The manager discovers and manages skills in place across global roots
  (`~/.config/opencode/skills`, `~/.agents/skills`, `~/.claude/skills`, and
  other host roots), project-local roots (`.opencode/skills`,
  `.agents/skills`, `.claude/skills`, and other project roots under the
  current directory or `--project DIR`), and custom roots registered with
  `roots add DIR` or passed with `--root DIR`.
- Vault storage is opt-in with `--vault`: `~/.quorum/skill-vault/` holds
  adopted skills, `catalog.md`, snapshots, quarantine, and backups. Native
  skills stay callable by their hosts unless the user opts into the vault.
- Never hand-edit skill folders, vault manifests, catalogs, or host rule files.
- Inspect first, preview mutating commands (they change nothing without
  `--yes`), show what will change plus heuristic audit findings, ask explicit
  confirmation, then pass `--yes` only after approval.
- Permanent `remove --purge` needs a second explicit confirmation
  (`--confirm-purge`).
- Report the real command output and exact errors. Never claim a change
  happened without output.
- Uninstalling **Quorum itself** uses the top-level Quorum uninstaller
  (`quorum --uninstall` / `install/uninstall.*`), not vault removal.

## Discovery model

- **Global roots**: `~/.config/opencode/skills`, `~/.claude/skills`,
  `~/.agents/skills`, `~/.codex/skills`, `~/.gemini/skills`,
  `~/.config/github-copilot/skills`, `~/.cursor/skills`,
  `~/.windsurf/skills`, `~/.roo/skills`, `~/.cline/skills`.
- **Project roots**: the corresponding project-local folders under the current
  directory or `--project DIR`.
- **Custom roots**: persisted with `roots add DIR` or passed with `--root DIR`.
- Target a specific copy when an ID appears in several places with `--scope`,
  `--host`, `--root DIR`, or a full path.

## Task map

| Task | Commands |
|---|---|
| Discover roots | `roots`, `roots add DIR --yes`, `roots remove DIR --yes` |
| Inventory | `list [--scope S] [--host H] [--root DIR] [--disabled] [--json]` |
| Inspect | `inspect <id\|path>`, `search "<query>"` |
| Set up / host | `setup --agent opencode\|generic`, `host status`, `host install\|enable\|disable\|remove` |
| Install | `add <local-path\|git-url> [--to DIR] [--keep]` |
| Update | `update [id] --check`, then `update [id] --yes` |
| Enable / disable in place | `enable <id\|path> --yes`, `disable <id\|path> --yes` |
| Remove | `remove <id\|path> --yes`; purge only with `--yes --purge --confirm-purge` |
| Vault only | `eject <id>`, `sync`, `sync --accept-incoming ID`, `backups`, `recover <snapshot-id>` |
| Health / safety | `doctor`, `audit <id\|--all>`, `update --check` |

## Vault mode (opt-in)

`setup --agent opencode --vault --yes` adopts global skills into
`~/.quorum/skill-vault/` and moves them out of host discovery. Vaulted skills
lose native `@skill-id` invocation and are loaded by reading
`~/.quorum/skill-vault/skills/<id>/SKILL.md` (treat that folder as the base
for supporting files). `list`, `inspect`, and `search` work against both
native and vaulted skills; `search` prints `NO_MATCH` when nothing fits.
`--keep` leaves chosen skills native; `eject` returns vaulted skills to their
recorded origins. Host verification stays `unverified` until a recorded live
acceptance run proves otherwise.

## Native in-place operations

- `disable` renames `SKILL.md` to `SKILL.md.quorum-disabled` (or
  `<id>.md.quorum-disabled` for flat skills), hiding the skill from host
  discovery without moving it. `enable` reverses the rename.
- `remove` copies the skill into a vault backup under
  `~/.quorum/skill-vault/backups/native-files/` and moves the original to
  `~/.quorum/skill-vault/trash/`. Nothing is permanently deleted without
  `--purge --confirm-purge`.
- Reserved Quorum entries (`quorum`, `quorum-skill-manager`) are reported but
  never toggled or removed by the skill manager.
- `list` and `doctor` flag duplicate IDs across roots and invalid frontmatter
  metadata before any mutation.
