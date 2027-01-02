# Pilot results — detection benchmark v1 (exploratory)

Date: 2027-01-02 · Protocol: [`README.md`](README.md) · Raw findings:
[`results/baseline.json`](results/baseline.json),
[`results/quorum.json`](results/quorum.json) · Scores:
[`results/scores.json`](results/scores.json) (deterministic, `score.mjs`)

## Headline result

**Parity.** On 16 seeded defects (security 4, reliability 6, performance 2,
testing 1, correctness 1, code-quality 2) plus clean controls, both arms
scored identically under the predeclared strict matching rule (same file +
root-cause keywords, one TP per defect):

| Arm | Findings | TP | FP | FN | Precision | Recall | F1 | Clean-control alarms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Baseline (plain review) | 16 | 15 | 1 | 1 | 0.9375 | 0.9375 | 0.9375 | 0 |
| Quorum Stage 1 | 16 | 15 | 1 | 1 | 0.9375 | 0.9375 | 0.9375 | 0 |

Both missed **B5** (duplicated validators with drifted rules) under the
strict keyword rule; both reported the weak order-validator half of that
defect, which the frozen rule counts conservatively as FP+FN. Neither arm
flagged any clean-control code.

## What this does and does not show

- Shows: blatant seeded defects of these families saturate — a competent
  plain review by the same model family finds the same defects. One run
  per arm is exploratory; this is not evidence of Quorum superiority (or
  inferiority) on real codebases.
- Does not show: production recall, fix effectiveness, or cost/quality
  trade-offs. Those need the discriminating follow-ups below.

## Exploratory observation (not a predeclared metric — do not headline)

The Quorum arm attached evidence labels to every finding, using
`Suspected` exactly where fixture context was incomplete (missing-auth
handler, floating promise, dead export with no call-site search). The
baseline arm carried no uncertainty labels. This was not part of the
primary endpoint and is reported only as a qualitative difference.

## Next (discriminating) design — v2

1. **Subtler defect families** that require execution or measurement, not
   just reading: spec-vs-code mismatches hidden in docs, boundary bugs
   only visible by running boundary tests, performance defects requiring
   measurement, concurrency interleavings, and performative tests that
   look convincing.
2. **Fix-effectiveness arm:** after detection, each arm fixes its findings;
   scored by hidden FAIL_TO_PASS tests per defect plus regression tests
   staying green (SWE-bench-style grading, kept separate from detection).
3. **Repeats & scale:** ≥3 attempts per arm, 30–60 defects across more
   fixtures, paired deltas with paired-bootstrap intervals; keep a
   held-out fixture set untouched during development.
4. **Historical-bug slice** (real bugs at buggy revisions) as the
   generalization check, reported separately from seeded results.

Until v2 runs, no benchmark number from this pilot should be presented
on the website or in marketing copy as a Quorum advantage.
