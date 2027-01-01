---
name: quorum-update
description: Use when checking whether Quorum is on the latest version, updating Quorum (the skill, the manager runtime, or the npm package), or asking "am I up to date?" — fast version comparison against npm, then an npm-based update when behind.
---

# Quorum Update

Fast path for one job only: check Quorum versions and update via npm when
behind. For every other skill operation, load `quorum-skill-manager` instead.
Never hand-edit installed skill folders or manifests.

## Fast check (read-only)

Run these four checks and compare against npm latest:

```text
npm view @bhany_24/quorum version
node <home>/.quorum/bin/quorum-skills.js runtime status
npm ls -g @bhany_24/quorum
```

Plus read the `"version"` field of the installed skill manifest
(`<agent skills dir>/quorum/.quorum-manifest.json`).

Report a small table: component / installed / latest / status. If everything
matches latest, say so plainly with the versions — done in seconds, no
further work needed.

## If behind: offer choices, then update via npm

Present the decision with the host's question control (concrete options,
user can type their own answer underneath):

- **Update now via npm (Recommended)**
- **Stay on the current version**

On "Update now", run in order (use the user's host; `opencode` by default):

1. `npm install -g @bhany_24/quorum@latest`
2. `npx -y @bhany_24/quorum@latest --update --global --agent <host> --companions existing --yes`
3. Refresh the manager from the new runtime:
   `node <home>/.quorum/bin/quorum-skills.js setup --agent <host> --yes`,
   then `quorum-skills.js sync --yes` (add `--fix-descriptions` only when
   doctor warns about trigger language).
4. Verify: `runtime status` shows the new version and `doctor` reports
   0 errors. Show before/after versions from real command output; never
   claim an update happened without it.

If npm or the network fails, report the exact error and leave the current
install untouched — the installer backs up before reinstalling, so a failed
update never leaves a half-updated skill.

<!-- quorum-skill-manager:owned -->
