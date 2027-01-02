# Installation

Core product: Quorum. Companions (Plannotator, Cloudflare Security Audit,
Context7, CodeGraph) are optional and independently managed.

## Install from npm

The scoped npm package `@bhany_24/quorum` is published on npm with automatic
provenance (OIDC trusted publishing):

```bash
npx @bhany_24/quorum                                # interactive
npx @bhany_24/quorum --local --agent opencode --companions none --yes
```

Requires Node.js 22+. Nothing is installed permanently.

### Install the skill only, via skills.sh

Quorum is also listed on [skills.sh](https://www.skills.sh/beso1227/quorum/quorum).
This installs just the skill files into the current project for supported
agents — use the Quorum installer above for the full setup (auto-recall
routing, skills-manager runtime, optional companions):

```bash
npx skills add Beso1227/quorum
```

### Install from GitHub or a clone

Without npm (or to run unreleased commits), install straight from GitHub or
from a clone:

```bash
npx --yes --allow-git=all github:Beso1227/quorum                     # interactive
npx --yes --allow-git=all github:Beso1227/quorum --local --agent opencode --companions none --yes

git clone https://github.com/Beso1227/quorum.git
cd quorum
npx .                                              # interactive
npx . --local --agent opencode --companions none --yes
```

Requires Node.js 22+ (and Git for the clone). Nothing is installed permanently.

The npm package only delivers the CLI wrapper. All installation logic stays in
`install/install.sh` and `install/install.ps1`.

## Platforms and shells

- **Windows**: the Node CLI runs PowerShell (`powershell.exe`, Windows
  PowerShell 5.1+), falling back to `pwsh` and then Git Bash `bash` if needed.
  Direct: `powershell -ExecutionPolicy Bypass -File install\install.ps1`.
- **macOS / Linux**: the Node CLI runs `bash` (`install/install.sh`), falling
  back to PowerShell 7 (`pwsh`) if bash is unavailable. The scripts are
  compatible with macOS system bash 3.2 and use `sha256sum`, `shasum`, or
  `openssl` for backup keys, whichever exists.
- **Other OSes**: works when Node.js 22+ and either `bash` or PowerShell 7
  (`pwsh`) are installed; `install.ps1` runs anywhere `pwsh` runs.
- **Home directory and paths**: `USERPROFILE` on Windows, `HOME` on
  macOS/Linux (with the other as fallback); paths use the host separator.
- **Git Bash / WSL**: the bash scripts resolve Windows `.exe`/`.cmd`/`.bat`
  shims when detecting agents and fall back to `USERPROFILE` if `HOME` is unset.

CI smoke tests cover `ubuntu-latest`, `macos-26`, and `windows-latest`,
including PowerShell 7 installer smoke on Linux/macOS.

## Direct scripts

Linux / macOS / Git Bash / WSL:
```bash
bash install/install.sh
```
Windows (PowerShell):
```powershell
powershell -ExecutionPolicy Bypass -File install\install.ps1
```
PowerShell 7 (any OS):
```powershell
pwsh -NoProfile -File install/install.ps1
```

The installer walks through agent selection, scope, companions, an installation
review with exact paths, then confirmation. It backs up existing installs on
`--update`, never overwrites unrelated config, and prints official companion
instructions without downloading anything silently.

## Non-interactive

```bash
bash install/install.sh --local --agent opencode --companions none --yes
bash install/install.sh --global --all --companions both --yes
bash install/install.sh --global --all --companions all --yes
bash install/install.sh --local --agent opencode --companions context7,codegraph --yes
bash install/install.sh --local --project /path/to/repo --agent codex --yes
```
PowerShell equivalents use `-Local`, `-Global`, `-Agent`, `-All`, `-Project`,
`-Companions`, `-Yes`; on any OS with PowerShell 7 run
`pwsh -NoProfile -File install/install.ps1 ...`.

## Options
`--local` / `--global` (scope), `--agent NAME`, `--dest PATH`, `--all`,
`--project PATH`, `--companions plannotator|cloudflare|context7|codegraph|both|all|none|existing`
(comma-separated combinations such as `context7,codegraph` are also accepted;
`both` = Plannotator + Cloudflare, `all` = all four; `existing` detects and
reuses global/local installs), `--yes`, `--update`, `--status`,
`--check-update`, `--rollback`, `--offline`, `--uninstall`, `--help`.

Documented-destination agent ids: `opencode`, `codex`, `claude-code`, `cursor`,
`windsurf`, `gemini-cli`, `github-copilot`, `cline`, `roo-code`.

Also supported: `aider`, `continue`, `sourcegraph-cody`, `tabnine`, `amazon-q`,
`jetbrains-junie`, `kiro`, `trae`, `qwen-code`, `augment-code`, `openhands`,
`devin`, `goose`, `zed`, `void`, `kilo-code`, `crush`, `amp`, `droid`, `replit`,
`antigravity`, `codebuddy`, `iflow-cli`, `codebuff`. Any other CLI agent id
(lowercase letters, digits, `.`, `_`, `-`) uses a clearly labeled generic
fallback path shown in the review step. For an agent with a different layout,
pass `--dest PATH` with `--agent NAME` to install into the exact directory that
agent reads:

```bash
npx @bhany_24/quorum --local --agent my-cli --dest ./.my-cli/skills/quorum --companions none --yes
```

`--dest` also works with `--update`, `--status`, `--rollback`, and
`--uninstall`. Full coverage policy: [`docs/agent-support.md`](agent-support.md).

## Updating

Installed skills are static snapshots. There is no background update check and
the skill never modifies itself or its host configuration while running.
Updating is always an explicit user action.

### Version manifest and backups

Every install writes `.quorum-manifest.json` inside the installed skill directory:

```json
{
  "product": "quorum",
  "version": "4.5.2",
  "installed_at": "2026-12-17T13:59:18Z",
  "scope": "global",
  "agent": "opencode",
  "origin": "/path/to/package"
}
```

When reinstalling over an existing install, the installer moves the old
directory into `~/.quorum/backups/<key>/<timestamp>` first (outside
agent skill directories, so hosts never discover backups as duplicate skills),
then copies the new version, writes a fresh manifest, and prunes backups so
only the 3 most recent remain per install path. Directories without a
`SKILL.md` are never replaced.

Installs created before manifest support have no manifest; `--status` reports
their version as unknown and an update adds the manifest.

### Commands

```bash
# Show every detected install (global + current project), its version, and
# the latest available version. --offline skips the latest-version check.
npx --yes --allow-git=all github:Beso1227/quorum --status
npx --yes --allow-git=all github:Beso1227/quorum --status --offline
npx --yes --allow-git=all github:Beso1227/quorum --status --global --agent opencode

# Compare installed vs latest available without changing anything.
# Exit codes: 0 = up to date / no installs, 10 = update available,
#             1 = could not determine latest version.
npx --yes --allow-git=all github:Beso1227/quorum --check-update

# Update: fetch the newest version, back up, reinstall, prune.
npx --yes --allow-git=all github:Beso1227/quorum --update --global --agent opencode --yes
npx --yes --allow-git=all github:Beso1227/quorum --update --global --all --yes
npx --yes --allow-git=all github:Beso1227/quorum --update --local --agent codex --yes

# The same commands also run from npm: npx @bhany_24/quorum@latest ...
# Roll back: restore the most recent backup for the selected agent/scope.
# The current install directory is replaced by the newest backup.
npx --yes --allow-git=all github:Beso1227/quorum --rollback --global --agent opencode --yes
```

Direct scripts accept the same flags: `bash install/install.sh --status`,
`powershell -ExecutionPolicy Bypass -File install\install.ps1 -Status`, etc.

`--status` and `--check-update` read the latest version from the repository's
`VERSION` on `main` (`raw.githubusercontent.com/Beso1227/quorum/main/VERSION`,
8 s timeout). The npm registry is only used as a fallback for the published
`@bhany_24/quorum` package, and only when its `repository.url` belongs to
`Beso1227/quorum`. If the machine is offline or neither source is reachable,
`--status` reports the latest version as unavailable and `--check-update`
exits `1`; installed versions are still shown from local manifests.

### Companions

Companions (Cloudflare Security Audit, Plannotator, Context7, CodeGraph) are
independent and are **not** updated by Quorum. Update them through their own
official mechanisms after reviewing upstream changes; never replace a
user-owned companion silently. The installer only detects existing installs or
prints official setup guidance — it never downloads, executes, edits MCP/agent
config, or builds an index automatically. See
`integrations/cloudflare-security-audit.md`, `integrations/plannotator.md`,
`integrations/context7.md`, and `integrations/codegraph.md`.

### Release flow (maintainers)

1. Bump the version in `VERSION`, `package.json`, and the top `CHANGELOG.md`
   heading. Installers and the CLI read `VERSION` / `package.json`. The two
   website copies (`website/app/layout.tsx`, `website/public/llms.txt`) are
   synced from `VERSION` by `website/scripts/sync-version.mjs` during website
   build/prepare, and `tests/verify.py` fails on any drift.
2. Run `python tests/verify.py` and `npm pack --dry-run`.
3. Commit, tag (`vX.Y.Z`), and push `main` plus the tag.
4. Create a GitHub Release from the tag with matching notes. Publishing the
   release runs `.github/workflows/publish.yml`, which checks the tag matches
   `package.json` and publishes `@bhany_24/quorum` through npm OIDC trusted
   publishing (automatic provenance, no long-lived token). Manual fallback:
   `npm publish` or `npm stage publish` + `npm stage approve <id>` (requires
   `npm login`, 2FA, and access to the `@bhany_24` npm scope).
5. Users update with `npx @bhany_24/quorum@latest --update ...` (or
   `npx --yes --allow-git=all github:Beso1227/quorum --update ...`).

## Quorum Skills runtime

The installers also copy the owned skills manager runtime to
`~/.quorum/bin/quorum-skills.js` and `~/.quorum/lib/quorum-skills/` when
Node.js is available. This makes `node ~/.quorum/bin/quorum-skills.js ...`
work offline after install and lets `npx @bhany_24/quorum skills ...` refresh
the owned files. Only owned, marked files are overwritten or removed.

```bash
# Native-first (default): install the manager skill; leave global skills native
npx @bhany_24/quorum skills setup --agent opencode --yes

# Opt in to vault storage
npx @bhany_24/quorum skills setup --agent opencode --vault --yes

# Inside OpenCode, `@quorum` goes straight to the audit workflow; use
# `@quorum-skill-manager` directly for skills, MCPs, and plugins.
```

The uninstallers remove only Quorum-owned runtime files and keep
`~/.quorum/skill-vault` plus all user skills. See
[`docs/skill-manager.md`](skill-manager.md) for the full command list, safety
model, discovery roots, and honest limits (vault mode moves skills out of
native discovery; `--keep` / `eject` are the escape hatches).

## Uninstall
```bash
bash install/uninstall.sh --local --agent opencode
powershell -ExecutionPolicy Bypass -File install\uninstall.ps1 -Local -Agent opencode
```
Removes only directories that contain a shipped `SKILL.md` with Quorum
frontmatter. Never
deletes shared parents, user-managed skills, or companion files. Backups under
`~/.quorum/backups/` are left untouched; remove that directory manually
if desired.

## Automatic invocation
The canonical `SKILL.md` description is the discovery mechanism. For Codex,
`config/agents/openai.yaml` sets implicit invocation true. If your host denies
the `skill` permission or requires approval, the installer will not silently
override it — grant permission through the host's normal settings. See
`references/automatic-invocation.md` and `docs/compatibility-matrix.md`.

## Verification
Run `python tests/verify.py`, then perform host-specific invocation tests from
`tests/README.md` and record results in `docs/compatibility-matrix.md`.
