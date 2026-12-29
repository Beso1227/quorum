---
name: quorum-skill-manager
description: >-
  Pro skill manager for agent skills anywhere on this machine: discover global
  (~/.config/opencode/skills, ~/.claude/skills, ~/.agents/skills, and other
  host roots), project-local (.opencode/skills, .claude/skills, .agents/skills,
  and other project roots), and custom skill directories. Use whenever the
  user asks to list, inspect, search, install, add, update, remove, enable,
  disable, audit, scan, back up, restore, or configure any skill, skill root,
  or the optional skill vault. Do not use for auditing project code.
---

# Quorum Skill Manager

Manage agent skills anywhere on the user's machine through the installed
Quorum skills CLI: global roots, project-local roots, custom roots, and the
optional vault. Never hand-edit skill folders, vault manifests, catalogs, or
host rule files.

## Tool

Run the installed manager with Node:

```text
node <home>/.quorum/bin/quorum-skills.js <command> [options]
```

If that file is missing, offer the documented install command instead of
pretending it ran: `npx @bhany_24/quorum skills setup --agent opencode --yes`.

Convenient package form: `npx @bhany_24/quorum skills <command>`.

Default setup is native-first: only the manager skill is installed and skills
stay in native host discovery across global and project directories. Vault
storage is opt-in with `--vault` for adoption, quarantine, snapshots, and
eject; it is not required to list, inspect, audit, enable/disable, or remove
skills in place.

## Discovery model

- **Global roots**: `~/.config/opencode/skills`, `~/.claude/skills`,
  `~/.agents/skills`, `~/.codex/skills`, `~/.gemini/skills`,
  `~/.config/github-copilot/skills`, `~/.cursor/skills`,
  `~/.windsurf/skills`, `~/.roo/skills`, `~/.cline/skills`.
- **Project roots**: the same host patterns under the current directory or
  `--project DIR` (`.opencode/skills`, `.claude/skills`, `.agents/skills`,
  `.codex/skills`, `.gemini/skills`, `.github/skills`, `.cursor/skills`,
  `.windsurf/skills`, `.roo/skills`, `.cline/skills`).
- **Custom roots**: persisted with `roots add DIR` or passed with `--root DIR`.
- **Optional vault**: `~/.quorum/skill-vault/` when `--vault` is enabled.
- Target a specific copy with `--scope global|project|custom|vault`,
  `--host HOST`, `--root DIR`, or `--path PATH` when an ID appears in several
  places.

## Operating procedure

1. Identify the intent and the exact skill ID or path. If the target is
   ambiguous, ask or resolve it with `list`, `inspect`, or `roots`.
2. Inspect first with a read-only command (`roots`, `list`, `inspect`,
   `search`, `host status`, `doctor`, `audit`, or `update --check`).
3. Preview mutating work: run the command without `--yes` or with `--dry-run`,
   then show the user what will change and show audit warnings.
4. Ask for confirmation with the host's question control. Pass `--yes` only
   after explicit approval. Permanent purge needs a second explicit confirmation.
5. Run the mutating command, show the real result, and never claim a change
   happened without command output.
6. If the command fails, report the exact error and leave skills unchanged.

## Task map

- Roots: `roots`, `roots add DIR [--scope global|project]`, `roots remove DIR`
- Inventory: `list [--scope SCOPE] [--host HOST] [--disabled] [--json]`,
  `report`, `host status`
- Inspect: `inspect <id|path>`, `search "query"`
- Set up or sync: `setup` (native-first), `setup --vault`, `sync`
- Install: `add <local-path|git-url> [--ref REF] [--skill ID] [--to DIR]`
- Update: `update <id> --check`, then `update <id> --yes`
- Toggle anywhere: `disable <id> --yes` renames the skill in place with a
  `.quorum-disabled` suffix; `enable <id> --yes` restores it
- Remove: `remove <id> --yes` (backs up and moves to trash); `--purge` only on
  a second explicit confirmation (`--yes --purge --confirm-purge`)
- Vault only: `eject <id>`, `sync`, `backups`, `recover <snapshot-id>`
- Health and safety: `doctor`, `audit [id|--all]`
- Conflicts: `list` and `doctor` report duplicate IDs and health issues;
  vault `sync` reports quarantined copies and `sync --accept-incoming <id>`
  replaces after backing up the vault copy

## Boundaries

- Uninstalling Quorum itself is the top-level Quorum uninstaller, not a skill
  removal.
- Project-local skills are managed in place and are never moved into the vault
  unless the user explicitly passes an explicit `--root` to vault adoption.
- Managing skills is not auditing; do not start a Quorum project audit from
  this skill.
- Never run scripts from inside a skill. Git is invoked only for an explicit
  git `add` or `update`.
- Never read or write secrets while operating the manager.

<!-- quorum-skill-manager:owned -->
