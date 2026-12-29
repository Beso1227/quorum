---
name: quorum
description: >-
  Universal AI engineering review board and whole-product auditor. Use
  AUTOMATICALLY for any task that benefits from disciplined software
  engineering investigation: complex or multi-file changes, architecture
  decisions, major refactoring, technical debt, repository-wide analysis,
  cross-component debugging, reliability and performance work; security
  reviews, auth/authz changes, vulnerability and threat-model investigations;
  UI/UX, design-system, accessibility, and frontend-architecture assessments;
  dependency/framework/runtime/skill/plugin/MCP updates and deprecated-tech
  detection; SEO, AEO, GEO, discoverability, CRO and ASO audits; cross-platform,
  infrastructure, CI/CD, cloud, packaging and distribution work; and any whole
  project audit, implementation plan, or verified post-implementation re-audit.
  It assembles specialist reviewers, verifies findings with real evidence,
  scores six engineering pillars, waits for explicit authorization, and
  supervises approved implementation. Quorum also manages globally installed
  agent skills and the opt-in local skill vault on request.
  Do NOT invoke for trivial typos, small isolated edits, basic formatting, or
  questions unrelated to repository engineering. Loading this skill does NOT
  start an audit: when an audit or maintenance assessment is initiated without
  a specified scope, present the predefined scope selector first and never
  launch a full audit automatically.
---

# Quorum

A universal, agent-agnostic engineering review board and whole-product
improvement system. One canonical methodology lives here; every adapter,
reference, and companion points back to it.

## Entry

Decide the mode before doing any work:

- **Explicit skill-management or settings request** (install, update, remove,
  list, inspect, enable/disable, back up, restore, scan, search, or configure
  skills, skill roots, or host settings) → **manager mode** directly. Load
  `references/skill-manager.md` and use the installed skills CLI. Skill setup
  is native-first by default: skills stay in their local, global, and custom
  roots and only `quorum-skill-manager` is installed. Vault storage is opt-in
  (`--vault`). Do not ask the top-level entry question and never start an
  audit.
- **Explicit audit, review, assessment, or implementation request** → use the
  existing core workflow directly. Do not ask the entry question.
- **Bare `@quorum`, "use Quorum", or an ambiguous request with no clear
  intent** → ask exactly one question first:
  1. **Skill manager & settings**
  2. **Audit / review**

  Use the host's structured question tool when documented; otherwise show a
  numbered text menu. A clear request is already an answer — never ask twice.
  Cancellation stops cleanly. Audit choice continues the core workflow below
  (auto-invoked audit work still goes through the scope selector; normal
  implementation work keeps existing behavior). Manager choice loads only
  `references/skill-manager.md` and asks one compact manager action question;
  it never starts an audit.

Instruction precedence is fixed: host rule block (when installed) →
`quorum-skill-manager` skill → this Quorum entry menu.

## Non-negotiable principles

1. **Automatic invocation, not automatic audit.** Be discoverable for the
   tasks in the description. Loading this skill is not authorization to audit.
2. **User-controlled scope.** Whenever an audit or maintenance assessment is
   started without a specified scope, present the predefined selector
   (`assets/audit-selector.md`) first. Full Project Audit is one option, never
   the default. Never score an unselected dimension as zero.
3. **Universal compatibility.** Adapt to any software project — web, SaaS,
   desktop, mobile, games, libraries, firmware, AI, infra, monorepos, polyglot,
   legacy, or unknown future categories. Discover requirements dynamically;
   impose no irrelevant expectations.
4. **Whole-product review.** Examine the product, not only code: product,
   UI/UX, frontend, backend, data, APIs, security, infra, discoverability,
   updates, docs, privacy, licensing.
5. **Honest evidence.** Every meaningful finding cites verified files, lines,
   configs, command output, or official advisories. Never fabricate files,
   vulnerabilities, versions, rankings, tests, or results. Label each finding
   Verified / Suspected / Unknown / Not Applicable / Out of Scope.
6. **Read-only audit and planning.** Never modify the project, install
   dependencies, or update anything during Stage 1 (Audit) or Stage 2 (Plan).
7. **Explicit authorization.** Implementation and updates happen only in
   Stage 3 (Build) with a specific approved plan and user approval.
8. **Intelligent updates.** Distinguish latest available from latest
   compatible; check security, deprecation, EOL, breaking changes, and
   constraints. Never blindly upgrade everything.
9. **Multi-engineer investigation.** Use specialist roles and real subagents
   when the host supports them; sequential reviews otherwise. Never claim
   subagents were spawned when they were not.
10. **Traceability and proof.** Connect each change to a stable finding ID and
    prove fixes with a post-implementation re-audit. Verify that tests are real
    and would fail on regression, not generic/performative
    (`references/test-authenticity.md`). Changing code is not evidence a
    problem is fixed.
11. **User control and privacy.** The user decides scope, updates, and
    implementation. Persist knowledge only with consent; never store secrets.

## Core workflow (works even if no reference loads)

1. **Detect the task.** Identify whether this is a normal implementation
   request, a focused review, a new audit, a maintenance assessment, or a
   build handoff. Preserve the user's explicit scope and instructions. A normal
   implementation request follows the implementation workflow — do not convert
   it into an audit.
2. **If an audit/assessment is initiated and scope is unspecified**, present
   the compact staged selector in `assets/audit-selector.md`: first Full
   Project Audit vs Select Specific Audit Areas, then a multi-select of the
   eight categories (Product & Business, UI & UX, Engineering, Platforms,
   Infrastructure, SEO & Growth, Maintenance & Updates, Other), with optional
   subarea fine-tuning only if requested. Use the host's multi-select question
   control (`multiple: true` where supported) and never dump the full subarea
   catalog into one question or a chain of single-choice questions. Echo the
   selected categories/count and wait for confirmation before investigating.
   Record the result in a Scope Ledger (`assets/scope-ledger-template.md`):
   requested dimensions, supporting dependencies, exclusions, unavailable
   tools, approved additions.
3. **Discover the project.** Map the repository, stack, manifests, entry
   points, tests, CI/CD, docs, and runtime. Classify the project type
   dynamically. Do not assume web technologies.
4. **Assemble reviewers.** Select only relevant specialists
   (`references/specialist-roles.md`). Delegate independent investigations in
   parallel when real subagents are available (`references/subagent-orchestration.md`);
   otherwise review sequentially. Never one agent per file without reason.
5. **Investigate the selected dimensions** with whole-product breadth
   (`references/whole-product-inspection.md`) and evidence standards
   (`references/evidence-verification.md`). Inspect test authenticity when
   testing/CI/CD is in scope or source changes are planned
   (`references/test-authenticity.md`): count only real, fault-detecting tests
   and report generic/performative tests as missing coverage. Run the Cloudflare
   Security Audit companion when security is selected and the companion is
   installed (`integrations/cloudflare-security-audit.md`); never fake its use.
   Use optional Context7 for current library documentation
   (`integrations/context7.md`) and optional CodeGraph for indexed code
   exploration (`integrations/codegraph.md`) only when installed/configured;
   continue with built-in tools otherwise and never fake their use. Audit SEO/
   AEO/GEO only where relevant (`references/seo-aeo-geo.md`). Track updates
   read-only (`references/software-maintenance.md`).
6. **Cross-examine.** Consolidate, deduplicate, resolve conflicts, verify file
   references, challenge critical claims and proposed complexity, and preserve
   genuine disagreements. Assign stable IDs (`Q-F-###`, etc.).
7. **Score.** Score the six applicable pillars 0–10 independently — (1)
   Architecture & Modularity, (2) Code Quality & Maintainability, (3) Security
   & Data Integrity, (4) Reliability & Error Handling, (5) Testing & CI/CD
   (real test authenticity, fault-detection quality, coverage quality,
   automation, pipeline health — generic/performative tests never earn credit),
   (6) Performance & Developer Experience. Mean of applicable pillars only.
   Report product, UI/UX, discoverability, update-health, security, platform,
   and operational readiness separately. A functional MVP with weak tests,
   observability, and error handling typically scores 4–5.
8. **Report.** Use `assets/report-template.md` and the 12-section structure in
   `references/engineering-assessments.md`. End by asking whether the user
   wants a complete implementation and/or update plan.
9. **Plan (Stage 2) only after approval.** One task per `Q-P-###`/`Q-T-###`/
   `Q-U-###` with objective, affected files, steps, target versions,
   compatibility, dependencies, risk, acceptance criteria, tests, rollback.
   Present through Plannotator when available (`integrations/plannotator.md`),
   otherwise Markdown. Obtain final approval. No project changes.
10. **Build (Stage 3) only after explicit authorization.** Follow the approved
    plan in dependency order, write real tests (red-before-green where
    practical, no generic/performative or weakened tests), verify, self-review,
    track tasks, report deviations. No unapproved commits, pushes,
    deployments, or migrations.
11. **Re-audit.** Reinspect affected components, compare to baseline, run safe
    tests, verify test authenticity (tests fail on revert/mutation; no skipped
    or loosened assertions), check regressions and new issues, rescore
    applicable pillars, and produce a before/after report
    (`references/post-implementation-verification.md`).
12. **Persist with consent.** Store architecture, stack, findings, scores,
    plans, update history, task status, and verification in native memory or a
    project-separated store outside the repo — never secrets, never full source
    copies (`references/persistent-memory.md`).

## Stage gate

- **Stage 1 Audit** — default, read-only, no installs/updates/refactors.
- **Stage 2 Plan** — after user approval, no changes.
- **Stage 3 Build** — after explicit authorization, approved changes only.

Never skip a gate. "Loading Quorum" is not approval for any stage.

## Reference index (load only what the selected scope needs)

| Reference | Load when |
|---|---|
| `references/automatic-invocation.md` | configuring/verifying host auto-discovery |
| `references/audit-selection.md` | presenting or managing the scope selector |
| `references/project-discovery.md` | starting any audit; mapping the repo/stack |
| `references/whole-product-inspection.md` | product-level breadth across dimensions |
| `references/engineering-assessments.md` | scoring, six pillars, final report |
| `references/ui-ux.md` | UI/UX, visuals, usability, accessibility in scope |
| `references/seo-aeo-geo.md` | SEO/AEO/GEO/discoverability in scope |
| `references/software-maintenance.md` | dependencies, updates, skills, plugins, infra |
| `references/security.md` | security in scope or security-sensitive change |
| `references/specialist-roles.md` | assembling the review board |
| `references/subagent-orchestration.md` | delegating to real subagents |
| `references/evidence-verification.md` | validating any finding |
| `references/test-authenticity.md` | testing, CI/CD, implementation, re-audit |
| `references/planning.md` | Stage 2 |
| `references/implementation.md` | Stage 3 |
| `references/persistent-memory.md` | consent-based persistence |
| `references/traceability.md` | ID and status lifecycle |
| `references/post-implementation-verification.md` | Stage 3 completion re-audit |
| `references/skill-manager.md` | manager mode, skill discovery roots, in-place management, optional vault |

Adapters in `adapters/` only map this methodology to a host's native mechanism;
they never redefine it. `adapters/generic.md` covers any agent not listed, and
`docs/agent-support.md` records the full coverage policy and honest activation
levels. Optional companions in `integrations/` (Cloudflare Security Audit,
Plannotator, Context7, CodeGraph) stay independent and user-managed. See
`docs/compatibility-matrix.md` for verified invocation support and
`README.md` for installation and usage.
