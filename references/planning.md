# Planning (Stage 2)

Begins only after the user approves moving from audit to planning. No project
changes are made in this stage.

## Plan requirements
For each task record:
- Task ID (`Q-P-###` for plan, `Q-T-###` implementation, `Q-U-###` update).
- Source finding ID (`Q-F-###`) it resolves.
- Objective.
- Affected files.
- Technical steps.
- Target versions where relevant (and latest compatible rationale).
- Compatibility notes.
- Dependencies and ordering.
- Risk level.
- Acceptance criteria.
- Tests: real behavioral assertions tied to acceptance criteria, including
  negative/edge cases; bug fixes require a regression test that fails before
  the fix (red-before-green). Generic or performative tests do not satisfy a
  plan (`test-authenticity.md`).
- Rollback strategy.

## Update plans
Follow `software-maintenance.md`: use the project's package manager, respect
constraints, include migration guides, tests, recovery strategy, and separate
read-only audit from approved build. Never plan unapproved global/OS/production
changes.

## Review & approval
Present the plan through Plannotator when available
(`integrations/plannotator.md`), otherwise Markdown (`assets/plan-template.md`).
Incorporate user annotations into a revised plan. Obtain final explicit
approval before any build. Traceability statuses in `traceability.md`.

## Guardrails
- No code edits, installs, updates, commits, pushes, or deployments in planning.
- Unresolved disagreements from cross-examination stay visible in the plan.
- Each task must be independently verifiable and reversible.
