# Tests and verification

Three kinds of tests and checks exist. Keep them distinct and never claim one
was run when it wasn't.

## 1. Static verification (automated, no network)

Run from the repository root:

```bash
python tests/verify.py
# or: py -3 tests/verify.py   (Windows)
# or: pwsh -Command "python tests/verify.py"
```

These are **structural checks only** — they gate docs/structure drift, not
behaviour. Behavioural coverage lives in `tests/skills.test.js`
(`node --test`, real CLI subprocesses in isolated temp homes). No coverage
percentage is gated; run `node --experimental-test-coverage --test tests/skills.test.js`
locally for an ungated baseline report.

`verify.py` checks required files, `SKILL.md` frontmatter, implicit-invocation
metadata, cross-references, test JSON validity, companion provenance, installer
flags, honest compatibility statuses, that every adapter points to the
canonical skill, that all 33 named adapters are listed in both installer
catalogs, and cross-OS installer invariants (HOME/USERPROFILE resolution,
host-separator path joins, bash fallbacks, CI platform matrix). Exit 0 = all
checks pass.

## 2. Automatic-invocation tests (host-specific, manual/assisted)

`tests/prompts.json` lists representative positive, negative, and scope-gate
prompts. For each supported agent/version:

1. Install Quorum via `install/`.
2. Confirm the skill is discoverable without typing its name.
3. Run each prompt and record whether the skill loaded.
4. For `scope_gate`, confirm a normal implementation request does **not** open
   the audit selector.
5. Record real results in `docs/compatibility-matrix.md`.

Only mark a host "verified automatic" after an actual discovery test on that
host/version. Otherwise mark "unverified" or "recommendation-based/manual".

## Honesty note

Static checks pass does not imply host discovery was tested. This repository
was authored without running a live agent on each host; all host-specific
activation statuses are therefore recorded as **unverified** until someone
runs section 2. Do not upgrade those statuses in documentation without a real
test result.
