# Implementation (Stage 3)

Begins only after explicit user authorization of a specific approved plan.

## Build agent rules
- Follow the approved plan in dependency order.
- Make only approved changes; do not opportunistically refactor beyond scope.
- Write relevant **real** tests for each change following
  `test-authenticity.md`: call production code, assert specific observable
  behavior, cover negative/edge cases, and make bug-fix tests fail before the
  fix (red) then pass after it (green). No assertion-free, tautological,
  mock-only, skipped, or always-passing tests; never weaken or delete existing
  assertions to make the run green.
- Verify as you go: tests, builds, lint, type checks, security checks where
  relevant, and critical workflow checks. Capture actual command output.
- When adding local, generated, or runtime artifacts or changing repository
  configuration, update `.gitignore`/config minimally, preserve existing user
  rules, follow current repository-host best practices (least privilege, pinned
  actions, required checks, secret scanning, dependency automation), and
  verify with `git status --short`, `git ls-files -ci --exclude-standard`, and
  `npm pack --dry-run` when packaging or user-facing config changes.
- Self-review the diff; track each `Q-T-###`/`Q-U-###` task status
  (`traceability.md`).
- Report deviations from the plan explicitly, with reason.
- On failure, stop the affected sequence and explain; do not guess forward.

## Update execution
Follow `software-maintenance.md` Build mode: check Git status first, preserve
uncommitted work, use the existing package manager, verify manifests/lockfiles,
run tests/builds/lint/types, inspect diffs, report actual results. Never update
global software, production infrastructure, OS packages, or third-party tools
without separate authorization.

## Prohibited without separate approval
Commits, pushes, branch operations, deployments, production migrations, or
changes to companion/user-owned files.

## Completion
A task is complete only when its acceptance criteria and tests pass and the
change is traceable to an approved finding/improvement. Completion then triggers
`references/post-implementation-verification.md`. Code changed is not proof the
problem is fixed.
