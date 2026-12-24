# Installation

Core product: Quorum. Companions (Plannotator, Cloudflare Security
Audit) are optional and independently managed.

## Install from a clone (npm publication pending)

The npm package is built and ready but **not yet published**, so
`npx quorum` does not work yet. Clone the repository and run the CLI from
the clone root:

```bash
git clone https://github.com/Beso1227/quorum.git
cd quorum
npx .                                              # interactive
npx . --local --agent opencode --companions none --yes
```

Requires Node.js 18+ and Git. Nothing is installed permanently. After
publication the same commands run as `npx quorum` — commands elsewhere in
this guide that use `npx quorum` describe that published form; from a
clone, run them as `npx . ...`. Registry-backed options such as
`npx quorum@latest --update` become available once the package is
published.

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
- **Other OSes**: works when Node.js 18+ and either `bash` or PowerShell 7
  (`pwsh`) are installed; `install.ps1` runs anywhere `pwsh` runs.
- **Home directory and paths**: `USERPROFILE` on Windows, `HOME` on
  macOS/Linux (with the other as fallback); paths use the host separator.
- **Git Bash / WSL**: the bash scripts resolve Windows `.exe`/`.cmd`/`.bat`
  shims when detecting agents and fall back to `USERPROFILE` if `HOME` is unset.

CI smoke tests cover `ubuntu-latest`, `macos-15`, and `windows-latest`,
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
bash install/install.sh --local --project /path/to/repo --agent codex --yes
```
PowerShell equivalents use `-Local`, `-Global`, `-Agent`, `-All`, `-Project`,
`-Companions`, `-Yes`; on any OS with PowerShell 7 run
`pwsh -NoProfile -File install/install.ps1 ...`.

## Options
`--local` / `--global` (scope), `--agent NAME`, `--dest PATH`, `--all`,
`--project PATH`, `--companions plannotator|cloudflare|both|none|existing`
(detect and reuse global/local installs), `--yes`, `--update`, `--status`,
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
npx quorum --local --agent my-cli --dest ./.my-cli/skills/quorum --companions none --yes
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
  "version": "4.0.2",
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

Legacy old-name installs are still handled so existing users migrate to the
latest Quorum:

- `project-counsel` (pre-4.0.0, `.pc-manifest.json`, Codex marker
  `.pc-managed-openai-yaml`) and `councilprime` (4.0.0, `.cp-manifest.json`,
  Codex marker `.cp-managed-openai-yaml`) are discovered next to the Quorum
  destination (globally, project-locally, and next to `--dest`) by `--status`,
  `--check-update`, and the uninstall scripts.
- `--status` marks them `[legacy old-name install; update migrates to Quorum]`;
  `--check-update` reports a migration as available and exits `10`.
- Installing or updating with Quorum moves each old-name skill directory into
  `~/.quorum/backups/<key>/<timestamp>` (so it leaves agent discovery and stays
  recoverable), removes the old manifest, cleans old Codex managed config, and
  installs the latest Quorum in the normal destination.
- `--uninstall` removes legacy copies and their managed config as well.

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
# This also migrates any old-name legacy installs for the selected scope.
npx --yes --allow-git=all github:Beso1227/quorum --update --global --agent opencode --yes
npx --yes --allow-git=all github:Beso1227/quorum --update --global --all --yes
npx --yes --allow-git=all github:Beso1227/quorum --update --local --agent codex --yes

# Once published to npm, the same commands also run as npx quorum@latest ...
# Roll back: restore the most recent backup for the selected agent/scope.
# The current install directory is replaced by the newest backup.
npx --yes --allow-git=all github:Beso1227/quorum --rollback --global --agent opencode --yes
```

Direct scripts accept the same flags: `bash install/install.sh --status`,
`powershell -ExecutionPolicy Bypass -File install\install.ps1 -Status`, etc.

`--status` and `--check-update` read the latest version from the repository's
`VERSION` on `main` (`raw.githubusercontent.com/Beso1227/quorum/main/VERSION`,
8 s timeout). The npm registry is only used as a fallback when the published
package's `repository.url` belongs to `Beso1227/quorum`; an unrelated package
holding the bare `quorum` name is ignored. If the machine is offline or neither
source is reachable, `--status` reports the latest version as unavailable and
`--check-update` exits `1`; installed versions are still shown from local
manifests.

### Companions

Companions are independent and are **not** updated by Quorum. Update
Cloudflare Security Audit and Plannotator through their own official
mechanisms after reviewing upstream changes; never replace a user-owned
companion silently. See `integrations/cloudflare-security-audit.md` and
`integrations/plannotator.md`.

### Release flow (maintainers)

1. Bump the version in `VERSION`, `package.json`, and the top `CHANGELOG.md`
   heading. Installers and the CLI read `VERSION` / `package.json`, so there is
   no third hardcoded copy.
2. Run `python tests/verify.py` and `npm pack --dry-run`.
3. Commit, tag (`vX.Y.Z`), and publish with `npm publish` (requires
   `npm login`).
4. Users update with `npx --yes --allow-git=all github:Beso1227/quorum --update ...` (or
   `npx quorum@latest --update ...` once published to npm).

## Uninstall
```bash
bash install/uninstall.sh --local --agent opencode
powershell -ExecutionPolicy Bypass -File install\uninstall.ps1 -Local -Agent opencode
```
Removes only directories that contain a shipped `SKILL.md` with Quorum
frontmatter or legacy `project-counsel` / `councilprime` frontmatter. Never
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
