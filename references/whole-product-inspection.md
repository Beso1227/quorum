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

## Repository hygiene
Tracked build/runtime/generated artifacts, untracked or unignored local state,
secret or `.env` files that could be committed, and `.gitignore` gaps or overly
broad rules. Check `git ls-files -ci --exclude-standard` for tracked files that
ignore rules already cover. Report gaps as findings with exact paths; do not
edit `.gitignore` during a read-only audit.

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
