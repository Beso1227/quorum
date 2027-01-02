# Adapter: OpenCode

Canonical methodology: `SKILL.md` (do not duplicate here).

## Skill ID
Path-derived: `quorum`. Place the canonical `SKILL.md` so OpenCode
derives this ID (e.g., a `quorum` skill directory).

## Discovery / implicit invocation
Model-invoked via the `description` frontmatter in `SKILL.md`. Keep it loaded.
Do not set `metadata.opencode/autoinvoke: false`. A clear model-facing
description with trigger branches is the discovery mechanism; do not add a
second trigger list here.

## Permissions
Verify the `skill` permission is allowed. If it is denied or requires approval,
explain the limitation and request permission — never silently override the
user's security policy. Preserve existing permission configuration.

## Scope selector UI
OpenCode's `question` tool supports multiple questions per call and multi-select
via `multiple: true`. Use it for the selector in `assets/audit-selector.md`:
- Ask the 2-option mode question first (Full Project Audit vs Select Specific
  Audit Areas).
- If specific areas are chosen, ask the 8 categories in ONE question with
  `multiple: true`, short labels, and detail in option descriptions, so the
  user can select several categories and press Next once.
- Always ask Step 3 next (all subareas of the selected categories vs pick
  exact subareas) — never skip it or start after the category pick; if the
  user picks exact subareas, ask one multi-select question per selected
  category only.
- Never pass the full subarea catalog to `question`, and never use single-choice
  questions for multi-select scope. If `question` is unavailable or denied, use
  the compact numbered text menu in `assets/audit-selector.md`.

## Installation
- Project-local: the agent's documented project-level skills directory.
- Global: the documented global skills directory.
- Use the installer in `install/`; it never overwrites unrelated config.

## Subagents
Use OpenCode's documented subagent mechanism for parallel specialist reviews
(`references/subagent-orchestration.md`); sequential otherwise.

## Companions
Cloudflare `security-audit`, Plannotator, Context7, and CodeGraph are
separately installed and user-managed. Load skills via their documented native
mechanisms, use Context7 MCP/CLI documentation tools only when configured, and
use CodeGraph MCP/CLI tools only for an indexed project (`.codegraph/`).
Otherwise continue with built-in tools and never fake their use. See
`integrations/`.

## Verification status
Implicit skill discovery: **unverified until tested** with `tests/prompts.json`.
Record the real result in `docs/compatibility-matrix.md`.
