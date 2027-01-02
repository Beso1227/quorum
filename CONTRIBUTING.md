# Contributing

## Development

Requirements: Node.js ^22.13.0 (lint devDependency floor; `.nvmrc` pins 24 for
contributors) or 24+, Python 3.12+ (`python3` on POSIX; `.python-version`
pins 3.12) for `tests/verify.py`, and bash and/or PowerShell for installer
changes. Runtime users need only Node >=22.

- Never push to `main` directly: it is protected (4 required status checks,
  enforced for admins too), so pushes fail remotely with `GH006`. Work on a
  branch (`fix/…`, `chore/…`), push the branch, and merge via pull request.
  One-time per clone, enable the tracked pre-push guard so VS Code/CLI pushes
  to `main` fail locally with these instructions instead:
  `git config core.hooksPath .githooks`.
- Run `python tests/verify.py` before every commit.
- Run `npm pack --dry-run` to inspect the published file list.
- Run `shellcheck install/install.sh install/uninstall.sh` when changing bash
  scripts; CI runs ShellCheck on Linux.
- Installer changes must be smoke-tested on bash and PowerShell: install,
  `--status --offline`, `--update`, `--rollback`, and `--uninstall`.
- Keep LF line endings for shell scripts and repository text files; `.ps1`
  files use CRLF (enforced by `.gitattributes`).

## Release checklist

1. Bump `VERSION`, `package.json`, and the top `CHANGELOG.md` heading. The two
   website copies (`website/app/layout.tsx`, `website/public/llms.txt`) sync
   from `VERSION` via `website/scripts/sync-version.mjs` (runs on website
   build/prepare); `tests/verify.py` fails if any copy drifts.
2. Refresh the committed dynamic badges from live data:
   `python .github/scripts/render_badges.py --out dist-badges`, then copy
   `dist-badges/*.svg` into `.github/badges/` and bump the `?v=` query on the
   README dynamic badge URLs to the new version (the read-only badge workflow
   validates rendering but cannot push to protected `main`). The downloads
   badge is the exception: the Website workflow re-renders it live from npm
   on every build (daily schedule included) and the README points at the
   Pages URL, so it never needs a manual refresh.
3. Run `python tests/verify.py` and `npm pack --dry-run`.
4. Commit on a release branch, merge to `main` via pull request (protected —
   direct pushes are rejected), then tag `vX.Y.Z` on `main` and push the tag.
5. Create a GitHub Release from the tag with the matching CHANGELOG notes.
   Publishing the release runs the `Publish` workflow
   (`.github/workflows/publish.yml`), which verifies the tag matches
   `package.json` and publishes to npm with OIDC trusted publishing
   (automatic provenance, no npm token).
6. Manual fallback: `npm publish` or `npm stage publish` + `npm stage approve
   <id>` (requires `npm login`, 2FA, and access to the `@bhany_24` npm scope).
7. Users update with `npx @bhany_24/quorum@latest --update ...` (or
   `npx --yes --allow-git=all github:Beso1227/quorum --update ...`).

## License and contributions

Quorum is released under the **MIT License** — see
[LICENSE](LICENSE). By submitting a pull request you agree that your
contribution is provided under the same MIT License; no CLA is required. Do not
contribute code you cannot license under MIT.

## Evidence and honesty

- Never fabricate findings, versions, tests, rankings, or host compatibility.
- Record host activation results in `docs/compatibility-matrix.md` only after
  real tests.
- Keep companions independent; never silently install or auto-update them.
- Do not commit secrets, tokens, or private source code.

## Commit identity

Commits in this repository should be authored and committed by the owner's
GitHub account (`Basem Hany <134738533+Beso1227@users.noreply.github.com>`).
