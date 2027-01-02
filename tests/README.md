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

## 3. Optional skill-context benchmark (manual, needs OpenCode)

`tests/skill-bench.js` measures always-on prompt overhead, skill routing, and
direct vault loading on a real OpenCode CLI. It is not part of `npm test` and
does not modify your normal profile.

1. Create two disposable HOME/USERPROFILE directories (`NATIVE_HOME` and
   `QUORUM_HOME`) and never point them at your real home.
2. Put a minimal `opencode.jsonc` (`{"$schema":"https://opencode.ai/config.json"}`)
   in each profile's `.config/opencode/` directory. Copy the same global skill
   folders into each profile's host discovery roots (`.agents/skills`,
   `.claude/skills`, `.codex/skills`, `.config/opencode/skills` for OpenCode).
3. Give both profiles access to the chosen model (for example an API-key
   environment variable or the free model used in the recorded run). Do not
   copy credentials or profile data into the repository.
4. Opt the Quorum profile into vault storage; setup is native-first by default,
   so pass `--vault`:
   ```bash
   # POSIX
   HOME="$QUORUM_HOME" npx @bhany_24/quorum skills setup --agent opencode --vault --yes
   ```
   ```powershell
   # PowerShell (restore after)
   $env:USERPROFILE = $QUORUM_HOME; $env:HOME = $QUORUM_HOME
   npx @bhany_24/quorum skills setup --agent opencode --vault --yes
   ```
5. From the repository root, run the same four prompts against both profiles:
   ```bash
   node tests/skill-bench.js \
     --native-home "$NATIVE_HOME" \
     --quorum-home "$QUORUM_HOME" \
     --opencode /path/to/opencode \
     --model opencode/hy4-flash-free \
     --repeats 3 --out skill-bench-results.json
   ```
   Add `--conditions baseline` for a quick two-run smoke check.

The script calls `opencode run --standalone --format json` and
`opencode session export --standalone` with each profile's `HOME`,
`USERPROFILE`, and XDG directories, then sums step token counts for the main
session. Native and vault profiles both use the same OpenCode CLI; the script
has no special-casing for vaulted profiles. Prompt tokens are `input + cache read`;
this is not a billing calculation. Report medians, correctness, runtime, model,
skill count, and repeats together; results vary by model, host, and inventory.
The recorded example is in
[`docs/benchmarks/opencode-hy4-flash-free-2026-12-26.json`](../docs/benchmarks/opencode-hy4-flash-free-2026-12-26.json)
and [`docs/skill-manager.md`](../docs/skill-manager.md#measured-impact-and-reproduction).

## Honesty note

Static checks pass does not imply host discovery was tested. This repository
was authored without running a live agent on each host; all host-specific
activation statuses are therefore recorded as **unverified** until someone
runs section 2. Do not upgrade those statuses in documentation without a real
test result.
