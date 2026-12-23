# Automatic invocation

Source of truth: the `description` in `SKILL.md`. This reference explains how
that description is discovered on each supported host. Adapters must not
create a second trigger list — they only point to this mechanism.

## Principle

Quorum is **model-invoked** on every host that supports implicit
skill activation. Its top-level description is a permanent context pointer
carrying distinct trigger branches. Keep it loaded; never disable it.

- Do not set `metadata.opencode/autoinvoke: false`.
- For Codex keep `allow_implicit_invocation: true` (or omit it where the
  documented default already allows implicit invocation) in `agents/openai.yaml`.
- For hosts without true implicit invocation, install a minimal documented
  routing instruction and label activation honestly as recommendation-based
  or manual. Never claim automatic activation without verification.

## Trigger branches (maintained in SKILL.md, mirrored here for review)

1. Complex or multi-file changes, architecture, refactoring, debt, repo-wide
   analysis, cross-component debugging, reliability/performance.
2. Security reviews, auth/authz, vulnerabilities, threat modeling.
3. UI/UX, design systems, accessibility, frontend architecture.
4. Dependencies, framework/runtime/skill/plugin/MCP updates, deprecations.
5. SEO, AEO, GEO, discoverability, CRO, ASO.
6. Cross-platform, infra, CI/CD, cloud, packaging, distribution.
7. Whole-product audits, implementation plans, verified re-audits.

Each is one branch. Do not add near-duplicate synonyms; sharpen existing
wording instead.

## Do-not-over-invoke branches

Trivial typos, isolated edits, basic formatting, unrelated questions, simple
explanations. For a small task needing one rule, load only the minimal
instruction where the host allows it. Intelligent assistance beats overhead.

## Critical distinction

Loading the skill ≠ authorizing an audit. A normal coding request follows the
implementation workflow. The scope selector (`assets/audit-selector.md`) appears
only when an audit or maintenance assessment is initiated with scope
unspecified. Never turn every development task into an audit.

## Verification

`tests/prompts.json` holds representative positive and negative prompts. Run
the host-specific check described in `tests/README.md` and record real results
in `docs/compatibility-matrix.md`. Only mark a host "verified automatic" after
an actual discovery test on that host/version. See `adapters/` per-host notes.

Coverage policy: `docs/agent-support.md` lists all supported agents and the
three honest activation levels (automatic / recommendation-based / manual).
`adapters/generic.md` covers any agent not in the list; it never claims an
unverified path or activation. Broad adapter coverage is not the same as
verified support — every entry stays unverified until tested.
