# Whole-product inspection

Inspect the entire product wherever the selected scope makes it relevant.
The product is more than its code. Adapt dimensions to project type; skip
irrelevant ones without scoring them.

## Product requirements
Purpose, features, user roles, business requirements, workflows, functional
completeness.

## UI and visual design
Typography, color systems, spacing, layout, visual hierarchy, components,
navigation, forms, buttons, modals, dialogs, notifications, loading/empty
states, error/success states, responsive behavior, visual consistency.

## UX and usability
User journeys, navigation clarity, onboarding, discoverability, accessibility,
feedback, error prevention, workflow friction, cognitive load, consistency.

## Frontend
Component architecture, state management, rendering, routing, forms,
validation, data fetching, caching, memory use, browser compatibility.

## Backend
Business logic, APIs, authN/authZ, service boundaries, background jobs,
transactions, concurrency, validation, error handling, logging.

## Database
Schemas, relationships, constraints, indexes, queries, migrations,
transactions, integrity, backups, recovery.

## API and integrations
Contracts, versioning, authentication, permissions, error handling, rate
limiting, idempotency, external services, webhooks.

## Testing and quality gates
Test frameworks, meaningful coverage, real vs generic/performative tests,
negative and edge cases, regression tests, test isolation, CI/CD pipelines,
quality gates, failure enforcement, release and rollback checks. Scan test
authenticity with `test-authenticity.md`; performative tests are treated as
missing coverage.

## Security and privacy
Secrets, access controls, encryption, sensitive data, input validation, trust
boundaries, vulnerabilities, dependency security. See `security.md`.

## Repository hygiene and settings
Inspect the repository itself as a product:
- **Git cleanliness:** no tracked build/runtime/generated/secret/local-state
  artifacts; no untracked or unignored local files; no tracked-but-ignored
  files (`git ls-files -ci --exclude-standard`); minimal, accurate `.gitignore`
  rules without masking source files.
- **Repository configuration:** `.gitattributes` line-ending and binary policy,
  `.editorconfig`, consistent LF/CRLF handling, executable bits, committed
  lockfiles, and no conflicting ignore or attribute rules.
- **Host settings (verify through the repository host API/UI; otherwise mark
  Unknown):** default-branch protection or rulesets, required status checks,
  strict/up-to-date checks, linear history and squash policy, conversation
  resolution, admin enforcement, merge methods, auto-delete branches, secret
  scanning with push protection, validity checks and non-provider patterns,
  Dependabot alerts/security updates/version updates, code scanning/CodeQL,
  Actions default read permissions, allowed actions, SHA-pinning enforcement,
  fork-PR approval, environments/secrets/OIDC, and wiki/project settings.
- **CI/CD and release:** least-privilege workflow permissions, actions pinned to
  full commit SHAs, timeouts, concurrency, no persisted checkout credentials,
  no script injection from untrusted contexts; checks run real tests and
  installers; package contents (`npm pack --dry-run`) and trusted
  publishing/provenance are verified; tag/version/release consistency is
  enforced.
- **Project metadata:** README, LICENSE, SECURITY policy, CONTRIBUTING,
  CODE_OF_CONDUCT, issue/PR templates, CODEOWNERS where ownership-based review
  is used, changelog, package metadata and files allowlist, topics, and
  dependency update automation.
- **History hygiene:** no secrets or large generated binaries in history;
  sensible commit/tag conventions; stale branches cleaned up.
Report gaps as findings with exact paths or verified host evidence; do not edit
`.gitignore` or settings during a read-only audit. State remote settings as
Unknown when they cannot be verified rather than assuming they are correct.

## Infrastructure and deployment
Servers, hosting, cloud, containers, networking, deployment, CI/CD,
monitoring, observability, disaster recovery.

## Other
Performance, accessibility, localization, SEO/AEO/GEO, platform compatibility,
licensing, documentation, product readiness.

## Rules
- Dynamically add dimensions as discovered, with user approval, logged in the
  Scope Ledger.
- Do not impose irrelevant expectations (e.g., SEO on a firmware product).
- Map each observed issue to a stable finding ID with evidence
  (`evidence-verification.md`).
