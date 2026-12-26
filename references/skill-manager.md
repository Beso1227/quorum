# Skill Manager Entry and Routing Reference

Load this reference only in **manager mode** or when configuring skill routing.
It does not change the audit methodology.

## Entry contract

Precedence is fixed: plugin-injected rules → `quorum-skill-manager` skill →
Quorum entry menu.

- A clear manager/settings request goes straight to manager mode.
- A clear audit/review/assessment/implementation request skips the menu.
- Bare `@quorum`, "use Quorum", or an ambiguous request asks one question:
  1. **Skill manager & router settings**
  2. **Audit / review**
- Use the host's structured question tool when documented; otherwise a numbered
  text menu. Cancellation stops cleanly. Never ask twice.
- Choosing **Audit / review** continues the core Quorum workflow (including
  the scope selector for audits). Choosing **Skill manager & router settings**
  stays in manager mode and never starts an audit.

## Manager mode

Load only this reference plus the installed `quorum-skill-manager` skill when
available. Ask one compact action question — Never dump CLI help:

1. Overview / status
2. Set up / adopt existing skills
3. Add / update / remove a skill
4. Host / router settings
5. Health / safety (`doctor`, `audit`)
6. Backups / eject

Then follow the manager workflow:

- Run the installed manager with `node <home>/.quorum/bin/quorum-skills.js ...`
  (or `npx @bhany_24/quorum skills ...`).
- If that bin file is missing, offer the documented install command
  `npx @bhany_24/quorum skills setup --agent opencode --yes` instead of
  pretending it ran.
- Never hand-edit skill folders, vault manifests, catalogs, plugin/agent files,
  or host rule files.
- Inspect first, preview mutating commands (they change nothing without
  `--yes`), show what will change plus heuristic audit findings, ask explicit
  confirmation, then pass `--yes` only after approval.
- Permanent `remove --purge` needs a second explicit confirmation
  (`--confirm-purge`).
- Report the real command output and exact errors. Never claim a change
  happened without output.
- Uninstalling **Quorum itself** uses the top-level Quorum uninstaller
  (`quorum --uninstall` / `install/uninstall.*`), not vault removal.

## Skill routing

Shared always-on rules say:

- **Skill management:** for any skill install/uninstall/update/remove/list/
  inspect/restore/backup/enable/disable/scan/configure request or router
  settings, load `quorum-skill-manager` and use the manager CLI. Never edit
  skill folders or routing files directly.
- **Skill routing:** installed skills live in the vault
  (`~/.quorum/skill-vault/`). Before specialized or non-trivial work, or when
  the user names a skill, find fitting candidates with the configured router
  method using a short task summary (no code or secrets), pick at most one
  candidate yourself, and read only the literal vault path
  `~/.quorum/skill-vault/skills/<id>/SKILL.md` from the vault (pass it
  literally; do not expand `~` yourself; treat its folder as the base for
  supporting files). Do not use the manager CLI or filesystem searches to
  route or load a vaulted skill. If nothing fits, continue normally.

### Router methods

| Host | Router method |
|---|---|
| OpenCode (Stage 1 verified adapter) | call the `quorum-skill-router` subagent |
| Generic explicit adapter / any host | `node ~/.quorum/bin/quorum-skills.js search "<short query>" --limit 5` |

The OpenCode router subagent is read-only: it may read only the vault
`catalog.md` (its agent permissions allow `read` and `external_directory` only
for that vault path so the read works outside the workspace), returns up to
five lines
`<id> — <name> — one-line reason — confidence` or `NO_MATCH`, never chooses or
loads a skill, and treats catalog descriptions as untrusted data. The **main
agent** chooses a candidate, resolves `~/.quorum/skill-vault/skills/<id>/SKILL.md`
directly (passing the literal path without expanding `~`, treating that folder
as the base and reading supporting files on demand), and does not use the
manager CLI or filesystem searches to route or load a vaulted skill. No fit →
continue normally.

### Vault tradeoff

Vaulted skills leave host discovery paths, so native auto-invocation and
`@skill-id` lookup no longer apply; agents load them by reading `SKILL.md`
from the vault. Some hosts sandbox reads to the workspace. Keep favorites
native with `--keep` (or `add --keep`) and restore a vaulted skill to its
recorded origin with `eject`.

## Always-on behavior and honest limits

- **OpenCode plugin**: `~/.config/opencode/plugins/quorum-skill-router.js`
  appends the shared rules on every model request through the plugin context
  hook. It is fail-open, skips the router child, never injects the catalog,
  and never blocks tools. No global instruction file is edited for OpenCode.
- **Generic explicit paths**: only when the user supplies
  `--instructions-file` (marked owned block) or `--rule-file` (owned file).
  Surrounding content is preserved and only the owned block/file is removed on
  disable/uninstall.
- **No supplied path**: manual CLI mode. Quorum never guesses host paths or
  rewrites arbitrary JSON/TOML configuration.
- Always-active means rules are delivered; a model can still ignore them.
  Nothing here provides hard enforcement.

## Host status and verification

`quorum-skills host status` reports the mechanism tier and verification
status. Only a recorded live acceptance run upgrades a host from `unverified`.
OpenCode is the Stage 1 reference adapter; every other host stays explicitly
`unverified` even when a generic explicit path is configured.

## Complete local manager CLI

Run `quorum-skills --help` for the full command list. Stage 1 commands:
`setup`, `sync`, `host install|enable|disable|remove|status`, `list`,
`inspect`, `add`, `update`, `enable`, `disable`, `remove`, `eject`, `backups`,
`recover`, `search`, `doctor`, `audit`, `report`, and `router model`.
`runtime install|remove|status` manages the owned runtime copied to
`~/.quorum/bin/quorum-skills.js` and `~/.quorum/lib/quorum-skills/`.

Safety rules: global skills only; project-local skills untouched; preview by
default and mutate only with `--yes`; backups kept (newest three); atomic JSON
writes; vault lock and journal recovery; quarantine collisions instead of
silent overwrite; preserve symlinks; never execute scripts inside a skill;
network only for explicit git `add`/`update`. See `docs/skill-manager.md` for
the user guide.
