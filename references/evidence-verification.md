# Evidence verification

Every meaningful finding must be verifiable. This is the board's fact-checking
standard and applies to specialists, subagents, and the Principal Engineer.

## Evidence ladder (strongest first)

1. Command output captured from the repo (test/build/lint/git output).
2. Exact file + line numbers / function / class / config / manifest.
3. Official dependency release notes, migration guides, and security advisories.
4. Reliable external documentation (official docs, standards).
5. Reasoned inference — label Suspected, never Verified.

## Labels

Use exactly one per finding: **Verified**, **Suspected**, **Unknown**,
**Not Applicable**, or **Out of Scope**.

## Verification loop

1. Claim is written with a precise location and expected content.
2. Re-open the cited location and confirm the claim still holds.
3. Check for counterexamples and nearby code that invalidates the claim.
4. Confirm the proposed fix actually addresses the root cause.
5. Record the evidence verbatim (redacting secrets) in the finding.

## Never

- Invent files, line numbers, vulnerabilities, versions, or test results.
- Treat a file timestamp as a version.
- Present memorized version numbers as current — query trusted registries.
- Fabricate search rankings, traffic, citations, or conversion metrics.
- Expose passwords, tokens, private keys, or private configuration.
- Present "tests pass" as proof of quality without checking that the tests make
  real assertions and would fail on regression (`test-authenticity.md`).

## Cross-examination

After specialists report, the Principal Engineer challenges critical claims:
verify file references, seek counterexamples, test alternative explanations,
and challenge unnecessary complexity. Preserve unresolved disagreement with
both positions stated. Only Verified findings drive scores and plans.
