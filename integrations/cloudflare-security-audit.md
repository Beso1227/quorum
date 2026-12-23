# Integration: Cloudflare Security Audit (official companion)

- Official repository: https://github.com/cloudflare/security-audit-skill
- Official skill directory: https://github.com/cloudflare/security-audit-skill/tree/main/skills/security-audit
- Skill ID: `security-audit`
- License: upstream MIT — preserved verbatim; record upstream commit/version.

This is an **external, independent companion**, not part of Quorum's
methodology. Do not rewrite, weaken, or duplicate its workflows, and never
claim Quorum implements its advanced security workflows. Build an
adapter around it; do not modify the skill to force conformity.

## Division of responsibilities
Quorum: decides scope, coordinates, receives findings, links them into
the report, folds fixes into plans, tracks approved changes, organizes
verification. Cloudflare Security Audit: performs the deep security
investigation. See `references/security.md`.

## Trigger
Use when a security audit, threat model, vulnerability discovery, attack-path
analysis, authN/authZ review, security-sensitive change, security-focused
branch/diff review, or independent finding verification is in scope. Use
focused guidance for focused questions; do not launch the full audit by default.

## Activation procedure
1. Check the skill is installed and the host supports its integration.
2. Load it through the host's actual documented native mechanism; read its
   current instructions.
3. Select the appropriate upstream workflow: guidance, unit review, diff
   review, full multi-phase audit, or threat-model drafting.
4. For expensive workflows, explain plan, delegation, execution requirements,
   costs/risks, and obtain approval when upstream requires it.
5. Collect structured findings; independently review important ones.
6. Merge only verified findings into report section 5, with attribution.
7. Do not run the same full audit twice unnecessarily.

## If not installed
Inform the user, offer the official install instructions, continue with native
security methodology where possible, and never pretend the skill was used.

## Execution isolation
Follow the upstream safe-execution boundary. Treat the repo as untrusted. Prefer
a disposable container/VM. For target-controlled code, require OS-enforced
sandbox (read-only repo, separate writable scratch, restricted network,
sanitized env, no host credentials, no home-directory access, resource limits,
isolated data, separated outputs). If unavailable: source-level review only,
mark execution-dependent findings as requiring validation, never claim
reproduction, and offer a safe verification procedure. Never attack production
or external targets without separate authorization.

## Installation & provenance
Install separately; never silently download/execute unverified code. Use the
official repo, verify source, preserve MIT license and notices, record upstream
version/commit, avoid symlinks into a mutable dev clone, avoid replacing an
existing user-owned `security-audit` without permission. Inspect upstream
changes before updating; support safe updates; preserve original files.

## Compatibility
Upstream documents OpenCode, Claude Code, Codex, and Pi/oh-my-pi integrations,
with Node.js and Git requirements. Do not infer support for other agents
without testing. Record actual verified status in
`docs/compatibility-matrix.md`.
