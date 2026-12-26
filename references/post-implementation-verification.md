# Post-implementation re-audit (mandatory)

After implementation or approved updates, return to audit mode and prove the
result. Code changes are not evidence a problem is fixed.

## Procedure
1. Reinspect the affected components with a fresh read.
2. Compare against the original baseline (findings and scores from Stage 1).
3. Verify each original problem is actually resolved.
4. Verify updated versions match the approved plan (manifests, lockfiles).
5. Run appropriate safe tests and builds; use the documented isolation boundary
   for target-controlled execution.
6. Verify test authenticity (`test-authenticity.md`): inspect the test diff for
   deleted/skipped/loosened assertions, green-washing (`|| true`,
   `continue-on-error`, swallowed failures), or assertion-free tests. Rerun the
   suite and confirm CI still fails on test failures. In a disposable scratch
   copy, revert/mutate the approved fix and confirm the new test fails; a test
   that stays green is performative, not proof.
7. Check for regressions in adjacent components.
8. Check repository hygiene and settings: run `git status --short --ignored`
   and `git ls-files -ci --exclude-standard`. Ensure generated, runtime, cache,
   build, and local-state artifacts introduced by the change are covered by
   `.gitignore`, no secret or `.env` files became trackable, and changed
   repository configuration (`.gitattributes`, `.editorconfig`, CI workflows,
   package metadata, lockfiles, and host settings where applicable) follows
   current best practices for least privilege, pinned actions, enforced
   checks, secret scanning, and dependency automation. Report gaps as
   findings; only authorized build changes may add minimal ignore/config
   entries, preserving existing user rules.
9. Identify newly introduced problems and assign new finding IDs. Record any
   performative or weakened tests as findings, not successes.
10. Recalculate only the applicable pillars (Testing & CI/CD counts real tests
    only; performative tests are absent coverage).
11. Produce a before/after report with evidence and final statuses.

## Outcomes
- Verified — original problem resolved, no regression, and real tests would fail
  without the fix and now pass.
- Partially completed — some criteria met; list remaining gaps.
- Failed verification — problem persists or regression introduced; do not mark
  fixed; recommend next action.

## Rules
- Read-only during re-audit except for authorized fixes in a new Build cycle.
- Cite evidence for every claim; never assume success from a diff.
- Update the traceability ledger and persisted knowledge (with consent).
