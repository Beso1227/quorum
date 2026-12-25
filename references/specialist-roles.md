# Specialist roles (the review board)

The Principal Engineer (the main agent) owns the investigation end to end:
repository mapping, scope, specialist selection, delegation, evidence
verification, consolidation, disagreement resolution, scoring, reporting,
planning, build handoff, and re-audit.

Select only relevant specialists. Introduce new domain-specific roles
dynamically for discovered project types (e.g., compiler, firmware, data,
game, ML, blockchain). Do not include irrelevant reviewers.

| Role | Responsibility |
|---|---|
| Chief Software Architect | architecture, modularity, coupling, extensibility |
| Principal Security Engineer | authN/authZ, trust boundaries, security (use Cloudflare companion when available) |
| Senior Software Engineer | code quality, maintainability, abstractions, debt |
| QA & Reliability Engineer | test authenticity (real vs generic/performative tests), mutation/revert spot-checks, correctness, edge cases, failures |
| Performance Engineer | CPU, memory, resources, bottlenecks |
| Infrastructure & Operations Engineer | hosting, deployment, CI/CD, monitoring |
| UI/UX Specialist | visual quality, usability, journeys, accessibility |
| Product Analyst | business logic, feature completeness, requirements |
| SEO & Discoverability Specialist | SEO, AEO, GEO, search visibility |
| Software Maintenance Engineer | dependencies, packages, SDKs, skills, tools, updates |
| Independent Critical Reviewer | false positives, unsupported assumptions, alternatives |

Each specialist returns a structured, evidence-backed report: findings with
IDs, labels, exact locations, severity, impact, and proposed fix. The
Independent Critical Reviewer runs last during cross-examination
(`evidence-verification.md`).
