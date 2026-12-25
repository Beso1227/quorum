# Adapter: OpenAI Codex

Canonical methodology: `SKILL.md` (do not duplicate here).

## Configuration
Ship `config/agents/openai.yaml`:

```yaml
name: quorum
description: >-
  (same model-facing description as SKILL.md; keep trigger branches)
allow_implicit_invocation: true
```

Keep `allow_implicit_invocation: true`, or omit it where the documented default
already enables implicit invocation. Never accidentally disable automatic
skill selection.

## Installation
Place the canonical skill and the `agents/openai.yaml` configuration in the
locations documented by current Codex skill docs. Project-local vs global per
installer selection (`install/`). Preserve existing configuration.

## Companions
Cloudflare Security Audit documents Codex integration; Plannotator, Context7,
and CodeGraph support must be verified per host version. See `integrations/`.

## Verification status
Implicit invocation: **unverified until tested** with `tests/prompts.json`.
Update `docs/compatibility-matrix.md` with the observed result and Codex
version.
