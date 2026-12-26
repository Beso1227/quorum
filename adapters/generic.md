# Adapter: Generic (any agent)

Canonical methodology: [`SKILL.md`](../SKILL.md). This adapter defines no
separate engineering method.

## Purpose
Coverage for any coding agent not listed in `adapters/`, including future
agents. Quorum is designed to work with any agent that can read
project instruction files, skills, rules, or context files.

## Requirements for support
A host is supportable when it can:
1. Read a Markdown instruction/skill file from a documented location, and
2. Apply that file's rules to the task at hand.

If the host has no such mechanism, only external guidance is possible — label
activation as manual and say so.

## Installation
Use a distinct, simple agent id (lowercase letters, digits, `.`, `_`, `-`):

```bash
npx @bhany_24/quorum --agent <agent-id> --local --yes
```

For an unlisted id the installer uses an explicitly labeled **generic
fallback** destination (project-local `.agents/<agent-id>/quorum`, or
global `<config>/<agent-id>/skills/quorum`) and prints it in the review
step. Verify that location against the host's current documentation before
confirming. Nothing is written until you confirm.

If the host reads a different directory, pass that directory explicitly with
`--dest` (works for named and unlisted agents, and with `--update`, `--status`,
`--rollback`, and `--uninstall`):

```bash
npx @bhany_24/quorum --agent <agent-id> --local \
  --dest ./.my-cli/skills/quorum --companions none --yes
```

This lets any CLI agent on Windows, macOS, or Linux receive the skill even when
its layout is not in the built-in catalog.

## Activation
Determined by the host. Three honest levels are used throughout this product:
- **Automatic** — verified implicit skill loading on a named host/version.
- **Recommendation-based** — a routing rule exists; selection is not guaranteed.
- **Manual** — the human must select or paste the instructions.

Never upgrade a level without an actual test.

## Verification status
**Unverified** by definition for an unlisted agent. Record results in
[`docs/compatibility-matrix.md`](../docs/compatibility-matrix.md).
