---
name: quorum-skill-manager
description: >-
  Use whenever the user asks to install, uninstall, update, remove, list,
  inspect, enable, disable, back up, restore, scan, or configure agent skills,
  the skill vault, skill routing, or router settings. Do not use for auditing
  project code.
---

# Quorum Skill Manager

Manage globally installed agent skills through the installed Quorum skills CLI.
Never hand-edit skill folders, vault manifests, catalogs, plugins, agents, or
host rule files.

## Tool

Run the installed manager with Node:

```text
node <home>/.quorum/bin/quorum-skills.js <command> [options]
```

If that file is missing, offer the documented install command instead of
pretending it ran: `npx @bhany_24/quorum skills setup --agent opencode --yes`.

Convenient package form: `npx @bhany_24/quorum skills <command>`.

## Operating procedure

1. Identify the intent and the exact skill ID. If the target is ambiguous, ask.
2. Inspect first with a read-only command (`list`, `inspect`, `search`,
   `host status`, `doctor`, `audit`, or `update --check`).
3. Preview mutating work: run the command without `--yes` or with `--dry-run`,
   then show the user what will change and show audit warnings.
4. Ask for confirmation with the host's question control. Pass `--yes` only
   after explicit approval. Permanent purge needs a second explicit confirmation.
5. Run the mutating command, show the real result, and never claim a change
   happened without command output.
6. If the command fails, report the exact error and leave the vault unchanged.

## Task map

- Overview/inventory: `list`, `report`, `host status`
- Set up or sync: `setup`, `sync`
- Install: `add <local-path|git-url> [--ref REF] [--skill ID]`
- Inspect: `inspect <id>`, `search "query"`
- Update: `update <id> --check`, then `update <id> --yes`
- Remove: `remove <id> --yes` (backs up and moves to trash); `--purge` only on a
  second explicit confirmation (`--yes --purge --confirm-purge`)
- Turn a skill off/on without deleting: `disable <id>` / `enable <id>`
- Keep native: `--keep` with `add` or `setup`
- Restore to host discovery: `eject <id>`
- Backups: `backups`, `recover <snapshot-id>`
- Router and always-on rules: `host status`, `host enable`, `host disable`,
  `router model [provider/model]`
- Health and safety: `doctor`, `audit [id|--all]`
- Conflicts: `sync` reports quarantined copies; `sync --accept-incoming <id>`
  replaces only after backing up the vault copy

## Boundaries

- Uninstalling Quorum itself is the top-level Quorum uninstaller, not a vault
  removal.
- Project-local skills are outside the vault and are never moved by this
  manager.
- Routing a task to a skill or loading a skill body for a task is not a manager
  action; follow the skill-routing rules and read the vault skill directly.
- Never run scripts from inside a skill. Git is invoked only for an explicit
  git `add` or `update`.
- Never read or write secrets while operating the manager.

<!-- quorum-skill-manager:owned -->
