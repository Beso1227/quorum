# Quorum detection benchmark (pilot v1)

Before/after benchmark for Quorum's Stage 1 audit: does following the Quorum
protocol find more real defects, with fewer false alarms, than a plain
code review of the same code?

## Design (predeclared before runs)

- **Task type:** review-only detection. Quorum is an audit/plan/build
  methodology, not a patch-authoring leaderboard entry, so SWE-bench-style
  resolved-rate is not the primary metric (see *Why not SWE-bench* below).
- **Fixtures:** three small dependency-free Node apps under `fixtures/`
  (shop-api, billing, config-loader) with seeded defects across security,
  correctness, reliability, performance, testing, and code quality, plus
  clean-control code that is correct and must not be flagged.
  Ground truth (defect IDs, root causes, keyword groups, clean controls)
  lives in `ground-truth.json` and was sealed before the runs; reviewers
  were instructed not to read it.
- **Arms (paired, same inputs):**
  - `baseline`: general code review, no special methodology or skills.
  - `quorum`: Quorum Stage 1 audit protocol, exact scope predeclared as
    full scope (all subareas) because the run is non-interactive; the
    interactive selector is replaced by that declaration.
- **Primary metric (predeclared):** defect-level precision / recall / F1.
  A finding is a true positive for a defect iff it names the same file and
  the same root cause (keyword groups in `ground-truth.json`). At most one
  TP per defect; further matches for the same defect are duplicates
  (reported, not counted as FP). Findings matching no defect root cause
  are false positives for the primary metric. Also reported: false alarms
  on clean controls, per-category recall, and raw TP/FP/FN counts.
- **Scoring:** deterministic script `score.mjs` implementing the rule
  above — no post-hoc adjudication discretion beyond the predeclared
  keyword groups. Genuine incidental issues outside the manifest are
  listed separately in the results file and still count as FP in the
  primary metric (conservative).
- **Invalidated first attempt (v1, discarded):** the initial fixtures
  contained comments labelling each defect, which contaminated both arms.
  Those runs were discarded unread for scoring; fixtures were rewritten
  with neutral comments (legitimate spec comments kept) and both arms
  re-run blind. The B3 keyword group was also widened for semantic
  paraphrases ("only asserts", "does not verify") *before* the rerun.
- **Repeats:** 1 run per arm in this pilot → explicitly **exploratory**.
  A publishable claim needs ≥3 independent attempts per arm and more
  distinct fixtures (see *Next steps*); repetitions cannot substitute
  for distinct tasks.

## Why not SWE-bench / patch-resolved rate

SWE-bench measures repository repair by a patch-authoring agent against
issue-derived tests. Quorum’s auditable claim at Stage 1 is *detection
quality with evidence*, and at Stage 3 *verified fixes*. Scoring a
review-only run as if it authored patches would mismeasure it. The
fix-effectiveness arm (hidden FAIL_TO_PASS-style tests per seeded defect,
regression tests staying green) is the planned Stage‑3 companion
benchmark, reported separately — never blended into one leaderboard
number.

## Threats to validity (disclosed, not hidden)

- Synthetic seeded defects may be more obvious than production defects;
  results do not establish production recall.
- Both arms were executed by the same underlying model family in fresh
  contexts, blind to ground truth; model identity and date are recorded
  in the results file. Judge bias is limited by deterministic scoring,
  but reviewer blindness relies on the prompt restriction (no sandbox
  enforcement in this pilot).
- N = 16 seeded defects in 3 fixtures. Small-sample results are
  exploratory; intervals would be wide and are not used to claim a
  general ranking.
- Cost/time are reported as wall-clock run duration only; token-level
  cost was not instrumented in this pilot.

## Next steps before any headline claim

1. ≥3 attempts per arm, interleaved; report mean/SD and paired deltas.
2. More fixtures (30–60 defects, more families, larger diffs) incl. a
   held-out set not used during development.
3. Stage‑3 fix arm: hidden tests per defect + mutation spot-checks on
   generated tests (test-authenticity), scored by test execution, not
   by the agent’s own report.
4. Historical-bug slice (real fixed bugs replayed at the buggy revision)
   as the stronger generalization check.

## Reproduce

```bash
node benchmarks/score.mjs benchmarks/results/<arm>.json   # per-arm scores
node benchmarks/score.mjs benchmarks/results/baseline.json benchmarks/results/quorum.json
```
