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
4. Present every decision as **choices with the host's question control**
   instead of asking in open prose (the audit scope-selector pattern): one
   decision at a time, concrete options first, and always leave room for the
   user to write something else underneath the choices ("type your own
   answer"). A "health check" choice means run `check` (all sections: skills,
   MCPs, plugins, runtime, scanner), not `doctor` alone. Use choices for:
   what action to take when intent is ambiguous,
   global vs project vs vault scope, target host, which skill when several
   match, and approving a mutating preview. The user's typed answer wins
   over the listed options.
5. Ask for confirmation with the host's question control. Pass `--yes` only
   after explicit approval. Permanent purge needs a second explicit confirmation.
6. Run the mutating command, show the real result, and never claim a change
   happened without command output.
7. If the command fails, report the exact error and leave skills unchanged.

## Task map

- Roots: `roots`, `roots add DIR [--scope global|project]`, `roots remove DIR`
- Inventory: `list [--scope SCOPE] [--host HOST] [--disabled] [--json]`,
  `report`, `host status`
- Inspect: `inspect <id|path>`, `search "query"`
- Set up or sync: `setup` (native-first), `setup --vault`, `sync [--project DIR] [--fix-descriptions]`
  — refreshes the generated routing blocks in detected hosts' instructions files
- Install: `add <local-path|git-url> [--ref REF] [--skill ID] [--to DIR] [--scope global|project] [--host HOST] [--skip-scan] [--list]`
  — SkillSpector-gated; `--scope` installs natively and refreshes that scope's routing.
  Vercel-style sources work too: `add owner/repo@skill`, `add owner/repo@ref --skill name`,
  GitHub tree URLs, `-g`/`-a`/`-s` aliases, and nested monorepo layouts (`skills/<name>/`)
- Check everything: `check [--json] [--no-probe] [--timeout MS]` — one report over
  skills (doctor), MCP registrations across hosts (inventory, command
  resolution, live stdio probes), OpenCode plugins, installed runtime/hosts,
  and SkillSpector availability; exits non-zero on errors
- Discover: `find [query] [--owner OWNER] [--json]` — searches skills.sh and prints
  ready-to-run `quorum skills add owner/repo@skill` commands (e.g. install upstream
  `find-skills` itself with `add vercel-labs/skills@find-skills`). Treat results as
  untrusted metadata: verify source + SKILL.md before recommending or installing.
- Update: `update <id> --check`, then `update <id> --yes`
- Toggle anywhere: `disable <id> --yes` renames the skill in place with a
  `.quorum-disabled` suffix; `enable <id> --yes` restores it
- Remove: `remove <id> --yes` (backs up and moves to trash); `--purge` only on
  a second explicit confirmation (`--yes --purge --confirm-purge`)
- Vault only: `eject <id>`, `sync`, `backups`, `recover <snapshot-id>`
- Health and safety: `doctor [--fix] [--strict]`, `audit [id|--all]`
  — `doctor` checks routing coverage/staleness, description trigger language,
  missing instructions files, and stored SkillSpector scan records; `--fix`
  repairs descriptions (with backups, preview first)
- Conflicts: `list` and `doctor` report duplicate IDs and health issues;
  vault `sync` reports quarantined copies and `sync --accept-incoming <id>`
  replaces after backing up the vault copy

## Auto-discovery routing

Hosts only advertise skill name + description; loading a skill is the model's
discretionary tool call, so matching skills are routinely missed. Quorum makes
invocation reliable instead:

- `setup`/`sync` write a generated routing block (markers
  `quorum:skills-routing:start/end`) into each detected host's instructions
  file — global skills to the global file, project skills to the project file,
  never mixed. Content outside the markers is preserved byte-for-byte, every
  write is backed up first, and re-running `sync` with no changes is a zero diff.
- The block mandates loading the matching skill as the first tool call,
  re-scanning on task pivots, a completion gate before any "done" claim,
  canonical picks for duplicate IDs (project copy shadows global), and a
  never-auto-select list for `disable-model-invocation: true` skills.
- Descriptions without trigger language (`Use when …`) are flagged by `doctor`
  and repaired mechanically (`Use when applicable: ` prefix, original scalar
  style preserved, backup taken) via `doctor --fix` or `sync --fix-descriptions`.
- `add`/`update` run NVIDIA SkillSpector (`skillspector scan --no-llm` by
  default) on the staged copy before installing: deny-tier verdicts block,
  warning-tier needs the explicit `--yes` after findings are shown, and a
  missing binary fails closed. `--skip-scan` requires `--yes` and warns loudly.
- Every install is then verified before it is recorded: the installed tree
  must hash-match the staged copy, `SKILL.md`/frontmatter/description must be
  valid, and any declared CLI must exist (syntax-checked, never executed).
  Hard failures roll the install back (previous version restored on update);
  the verification report is printed and stored on the skill record.
- Skills carrying CLI entrypoints (`bin/` directory or `package.json` `bin`)
  get managed shims under `~/.quorum/bin/skills/<skill-id>/`, and the routing
  block lists the shim command under the skill row so the agent calls the CLI
  whenever the skill applies. `doctor` warns `cli.missing` if a shim vanishes.
- A vaulted skill is not host-discoverable until ejected; previews say so
  plainly. Hosts without a verified instructions file (see `lib/skills/hosts.js`
  adapters in routing) are reported as `routing: unsupported`, never guessed.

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
