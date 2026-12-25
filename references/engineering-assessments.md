# Engineering assessments and final report

## Six engineering pillars (score applicable ones independently, 0–10)

1. **Architecture & Modularity** — boundaries, coupling, cohesion, extensibility.
2. **Code Quality & Maintainability** — clarity, abstractions, debt, conventions.
3. **Security & Data Integrity** — trust boundaries, secrets, validation, authZ.
4. **Reliability & Error Handling** — failures, retries, edge cases, recovery.
5. **Testing & CI/CD** — real test authenticity, fault-detection quality,
   coverage quality, automation, pipeline health.
6. **Performance & Developer Experience** — resource use, speed, tooling, docs.

Scale:
| Score | Meaning |
|---|---|
| 0–2 | Fundamentally broken or critically unsafe |
| 3–4 | Poor engineering maturity |
| 5–6 | Functional but materially deficient |
| 7–8 | Strong engineering quality |
| 9–10 | Exceptional, demonstrably production-grade |

A functional MVP without meaningful tests, observability, or hardened error
handling generally scores 4–5. Use the mean of applicable pillars only. Do not
score excluded dimensions as zero, and never present a focused review as a
project-wide rating.

**Test authenticity gate:** audit tests with `references/test-authenticity.md`
before scoring pillar 5. Only real, fault-detecting tests count as coverage;
generic, self-fulfilling, assertion-free, skipped, or always-passing tests are
findings and count as absent. Never let test count or coverage percentage hide
performative tests. Record counts (total/real/weak/performative/skipped), CI
enforcement, and any mutation/revert spot-check result.

## Separate product assessments (never hidden inside a code score)
Product experience, UI/UX, discoverability, software-update health, security
maturity, platform compatibility, operational readiness. Each gets its own
honest verdict with evidence. Excellent backend never masks poor UX.

## Final report structure (12 sections)

1. **Audit Summary** — classification, selected scope, repository coverage,
   main results, limitations.
2. **Honest Engineering Scorecard** — six pillars, numbers, evidence, bottlenecks
   (include test authenticity verdict and real-vs-performative counts).
3. **Product and UI/UX Assessment** — visuals, usability, functionality, workflows.
4. **Architecture and System Assessment** — frontend, backend, APIs, DB,
   integrations, infrastructure.
5. **Security Assessment** — Cloudflare findings where used + verified Q findings.
6. **SEO, AEO, GEO and Discoverability** — applicable findings only.
7. **Software Updates and Maintenance** — outdated deps, tools, skills, plugins,
   runtimes, vulnerabilities, with source citations.
8. **What Is Actually Working Well** — verified strengths.
9. **Critical Issues** — finding IDs, files, evidence, severity, impact, exact fixes.
10. **High-Leverage Improvements** — better architecture/implementations,
    alternatives, trade-offs.
11. **Phased Roadmap** — Phase 1 critical fixes, Phase 2 structural, Phase 3
    performance/polish; impact, dependencies, risks, estimated effort.
12. **Final Verdict** — overall maturity and best next steps. End by asking
    whether the user wants a complete implementation and/or update plan.

Use `assets/report-template.md`. Every score and claim traces to a Verified
finding. Unknowns and Out-of-Scope areas are stated plainly.
