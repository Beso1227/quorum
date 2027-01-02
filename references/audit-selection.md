# Audit selection

Mandatory interactive gate before any new audit or maintenance assessment.
Full Project Audit is never automatic.

## Required interface

Present the selector from `assets/audit-selector.md` as a compact staged flow:

1. **Mode (2 options):** Full Project Audit or Select Specific Audit Areas.
2. **Categories (8, multi-select):** Product & Business, UI & UX, Engineering,
   Platforms, Infrastructure, SEO & Growth, Maintenance & Updates, Other.
3. **Required exact-scope step (never skip):** immediately after the category
   pick, ask whether to audit all subareas of the selected categories or to
   pick exactly which subareas. If picking exact subareas, select individual
   subcategories per selected category (only categories already picked) from
   the catalog below. Picking categories alone never starts the audit.

### Rendering rules

- Use the host's multi-select question control where available (`multiple: true`
  in OpenCode's `question` tool) so the user selects several categories and
  confirms once. Never encode multi-select as a chain of single-choice
  questions.
- Never dump the full subcategory catalog into one question or one giant table.
  Show the compact category menu; expand subcategories only for the categories
  the user picked, and only after the required exact-scope step.
- If the host only supports single-choice questions or has no question tool,
  use the compact text fallback in `assets/audit-selector.md` and accept
  comma-separated numbers such as `3,7`.
- Keep option labels short; put detail in descriptions.
- Echo the exact final scope (categories plus all subareas, or the exact
  subareas picked) and count, ask for confirmation, and do not begin
  investigation until the user confirms. Never begin after Step 2 alone.

## Categories and subcategories

Catalog for fine-tuning and Scope Ledger mapping (not shown all at once):

- **Product & Business:** product functionality, business logic, feature
  completeness, user workflows, product readiness.
- **UI & UX:** visual design, UX, usability, design systems, frontend,
  responsive design, accessibility, navigation and interactions.
- **Engineering:** architecture, code quality, backend, APIs, database,
  security, reliability, repository hygiene and repository settings
  (`.gitignore`, `.gitattributes`, `.editorconfig`, lockfiles, branch
  protection/rulesets, secret scanning, dependency automation, CI permissions
  and action pinning, package/release metadata, community files), testing
  (including test authenticity — real vs generic/performative tests),
  performance, scalability.
- **Platforms:** Windows, Linux, macOS, Android, iOS, cross-platform,
  hardware/embedded, packaging and installation.
- **Infrastructure:** hosting, servers, cloud, networking, containers, CI/CD,
  deployment, monitoring, disaster recovery.
- **SEO & Growth:** technical/on-page/content/local/international/e-commerce
  SEO, AEO, GEO, AI discoverability, voice search, ASO, social discoverability,
  CRO, analytics.
- **Maintenance & Updates:** outdated dependencies, packages/libraries,
  frameworks, SDKs, runtimes, compilers, dev tools, agent skills, plugins,
  extensions, MCP servers, Docker images, CI deps, infra components, deprecated
  tech, security updates, full update assessment.
- **Other:** documentation, developer experience, localization, privacy,
  licensing, compliance, custom project-specific assessments.

## Behavior

- Support multiple selections at category level; support select-entire-category,
  individual subcategories via fine-tune, clear/back where the host allows, and
  confirm.
- Display the number of selected categories/areas.
- Use native multi-select controls where the host supports them; otherwise the
  compact numbered text menu.
- Never require typing a custom scope. An optional custom objective may be
  offered but is never mandatory.
- Do not begin investigation until the user confirms.

## Scope Ledger

On confirmation, create a ledger (`assets/scope-ledger-template.md`) recording:
requested dimensions, supporting dependencies allowed, excluded areas,
unavailable tools, and approved additions.

Rules:
- Excluded dimensions are not scored and are reported as Out of Scope, never 0.
- Investigate a supporting dependency only when the selected scope requires it.
- A focused assessment is never presented as a complete project audit.
- New dimensions discovered mid-audit are added only with user approval and
  logged as "approved additions."
