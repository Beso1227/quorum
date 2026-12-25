# Adapter: Claude Code

Canonical methodology: `SKILL.md` (do not duplicate here).

## Discovery
Claude Code activates skills via frontmatter `name`/`description` (model
invocation). Keep the description from `SKILL.md` intact — it is the discovery
pointer. Do not set `disable-model-invocation`. Verify behavior against current
official docs, which may add fields.

## Installation
- Project-local: documented project skills directory.
- Global: documented global skills directory.
- Installer in `install/`; no unrelated config overwrites.

## Subagents / companions
Use Claude Code's documented subagent mechanism where supported. Cloudflare
Security Audit and Plannotator both document Claude Code integration; load via
their native mechanisms. Context7 and CodeGraph support depends on each host's
configured MCP/CLI and index; verify before use. See `integrations/`.

## Shared instruction files
If automatic invocation requires editing a user-owned `CLAUDE.md`, preview the
proposed change and obtain permission first. Never overwrite existing user
instructions.

## Verification status
Description-based activation: **unverified until tested** with
`tests/prompts.json`. Record in `docs/compatibility-matrix.md`.
