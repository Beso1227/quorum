# Test authenticity — real tests, not performative tests

A passing suite is evidence only when it would fail if the behavior were wrong.
Generic tests that exist to make the run green create false confidence and let
real defects reach users. Treat performative tests as **missing tests**, not as
coverage, and report them as findings.

## What counts as a real test

A real test:

- executes the actual production code or contract under test (not a copy,
  fake reimplementation, or mock of the subject itself);
- asserts specific, observable behavior with expected values tied to a
  requirement or acceptance criterion;
- can fail: at least one meaningful assertion actually depends on the changed
  behavior;
- proves fault detection: if the behavior is broken or reverted, the test fails
  (mutation, fault injection, or red-before-green check);
- covers meaningful negative, boundary, error, and regression cases where
  relevant — not only the happy path;
- is deterministic and isolated (controlled clock/randomness/network, no order
  dependence, no sleeps used as synchronization);
- runs in CI on the relevant path, and failures block the change instead of
  being ignored or advisory;
- for a bug fix, reproduces the bug before the fix (red) and passes after it
  (green);
- for a new feature, verifies acceptance criteria through public behavior, not
  merely that a function exists or returns truthy;
- avoids over-mocking: mocks at real boundaries are fine, but mocking the unit
  under test or asserting only that mocks were called proves nothing;
- keeps existing assertions intact unless the requirement changed, in which
  case the change is explained and justified.

## Red flags — scan for performative or generic tests

Do not rely on the test count or coverage percentage alone. Inspect the tests.

### Assertion-free or tautological tests
- Tests with no assertions, assertions disabled, or conditionally skipped.
- `assert True`, `assert 1 == 1`, `expect(true).toBe(true)`, self-equality.
- Only logging, printing, sleeping, or instantiating code without checking a
  result.
- Assertions that are always true regardless of behavior (e.g. asserting a
  type, non-null, or "defined" without calling the code or checking its output).

### Self-fulfilling or fake tests
- Expected values computed by calling the same function/logic under test
  (circular oracle).
- Reimplementing the behavior inside the test and comparing the copy to the
  original.
- Mocking the function/class under test and asserting the mock was called.
- Assertions on hardcoded fixtures that never exercise production code.
- Snapshots auto-generated from current output with no review and no
  behavioral assertion.
- Tests that only import a module or verify constants/types exist.

### Green-washing failures
- `try/catch` or `try/except` that swallows failures and passes.
- `pytest.skip`, `xfail`, `@Disabled`, `.skip`, `.only`, `xit`, `t.Skip`,
  `ignore` annotations, or empty generated test loops that inflate counts.
- Test configs or CI commands that cannot fail: `|| true`, `continue-on-error`,
  `--exit-zero`, `allow_failure`, warnings-only, or tests omitted from CI.
- Commented-out assertions, "TODO: real test", "placeholder", "for now",
  "just make it pass" markers.
- Assertions guarded by environment checks that never run in CI.
- Deleting, skipping, or loosening existing tests to get a green build.
- Production branches that only exist for tests or bypass logic when tests run.

### Weak coverage disguised as coverage
- Only happy-path smoke checks ("status 200", route responds, render doesn't
  throw) with no content, state, permission, or side-effect assertions.
- High line coverage from executing code without checking outcomes; coverage
  exclusions added to hide untested logic.
- Near-duplicate trivial tests padding the count.
- Critical paths (auth, payments, data writes, migrations, security checks)
  covered only by mocks, skipped tests, or nonexistent tests.
- No assertion on the actual consequence: database row, emitted event, return
  contract, error type, HTTP body/permission, file change, or rendered output.

## Audit scan procedure

1. **Inventory the test setup.** Locate test frameworks, configs, helper/
   fixture files, CI workflows, test scripts, and exclusion/skip settings.
   Check CI actually invokes the tests and fails the job on failure.
2. **Run what is safe.** Within the documented execution boundary, run the
   suite and record real output, counts, skipped/disabled tests, and CI
   enforcement. Never fabricate command output; if execution is unsafe or
   unavailable, label execution checks as not run.
3. **Triage test files.** For each test (or representative group), identify:
   production code exercised, assertions and expected values, negative/edge
   cases, and which acceptance criterion it proves. Flag every red flag above
   with exact file and line.
4. **Check helpers and fixtures.** A blanket pass helper, permissive mock,
   swallowed assertion wrapper, or auto-approving setup can make many tests
   performative at once.
5. **Spot-check fault detection.** In a disposable scratch copy or sandbox
   (never modify the target in audit/plan mode), break a critical condition or
   return value and run the targeted tests. They must fail. For bug fixes,
   revert the fix in the copy and confirm the regression test fails. Record the
   mutation and result. If safe execution is unavailable, report the test as
   unproven rather than real.
6. **Assess CI enforcement.** Verify tests run on the relevant changes, failures
   block merges/releases, and skip/allow-failure policies do not hide failures.
7. **Report the authenticity verdict.** Use:
   - **Real** — would catch a regression in its stated behavior.
   - **Weak** — asserts something but misses critical behavior/edges.
   - **Performative** — generic, self-fulfilling, always-passing, or skipped.
   - **Absent** — no meaningful test for the behavior/critical path.
   Count Real tests only as coverage. Performative tests are findings
   (`Q-F-###`), not evidence. Cite exact lines and the reason each flagged test
   cannot fail.

## Scoring and reporting

- The **Testing & CI/CD** pillar measures real test authenticity and fault
  detection, not test count or coverage percentage.
- Many passing performative tests do not raise the score. A suite dominated by
  them, or critical paths protected only by them, typically scores 0–4 on this
  pillar and produces findings.
- Never state "tests pass, so the change is safe/verified". State which real
  behaviors are tested, what was executed, what mutation/revert check failed
  (proving detection), and what remains untested.
- Report the test authenticity verdict and counts (total/real/weak/performative/
  skipped) in the scorecard evidence or a short subsection under the
  Testing & CI/CD pillar. Include CI enforcement and mutation spot-check
  results.

## Planning and implementation requirements

- **Stage 2 (Plan):** specify tests that prove each task's acceptance criteria,
  including a failing-before-fix regression test for bugs and meaningful
  negative/edge assertions. Generic smoke tests are not acceptance tests.
- **Stage 3 (Build):** write the real test first where practical; confirm it
  fails for the expected reason (red), implement the approved change, then
  confirm it passes (green). Keep tests deterministic and in the suite CI runs.
  Do not add assertion-free tests, skip failing tests, weaken/delete existing
  assertions, add `|| true`/`continue-on-error`, or special-case production code
  for tests. If behavior cannot be tested safely, stop and report the blocker
  instead of faking coverage.
- **Re-audit (`post-implementation-verification.md`):** inspect the test diff for
  deleted/skipped/loosened assertions or green-washing; rerun the suite; perform
  the revert/mutation spot-check in a scratch copy to prove the new tests would
  fail without the fix. A change is not verified while its proof is performative.

## Never

- Count a performative or generic test as passing evidence.
- Claim tests verify behavior when only existence, status, mocks, or snapshots
  were checked.
- Weaken tests or hide failures to make a result look green.
- Fabricate test output, mutation results, coverage, or skipped counts.
- Modify target code or tests during read-only Audit/Plan stages.
