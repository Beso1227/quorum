# Software maintenance and update engine

## Modes (never conflated)
- **Audit mode** — read-only version discovery and compatibility analysis.
- **Planning mode** — prepare an update plan, no changes.
- **Build mode** — perform only explicitly approved updates.

## Ecosystems to inspect
npm, pnpm, Yarn, Bun; pip, uv, Poetry, Conda; Cargo; Go modules; NuGet; Maven;
Gradle; Composer; Bundler; Swift PM; CocoaPods; Flutter/Dart; C/C++ package
managers; and any discovered ecosystem. Also: languages/runtimes/SDKs/
compilers/frameworks/build/test/lint tools; agent skills, plugins, extensions,
MCP servers; GitHub Actions/CI deps, Docker/base images, Kubernetes, Helm,
Terraform providers; and — only when explicitly selected and authorized —
relevant local developer tools. Distinguish project-local, user-global, and OS
packages. Never scan unrelated private home-directory data.

## Update intelligence (per component)
Installed/locked version, declared constraint, latest available, latest
compatible, patch/minor/major availability, security status, deprecated and
EOL status, compatibility, breaking changes, maintenance status. Query trusted
registries, official release notes, migration guides, and advisories. Never
rely on memorized versions; never invent availability when offline. Distinguish
latest available from latest compatible.

## Security review
Known vulnerable deps, advisories, CVEs, vulnerable transitive packages,
abandoned deps, unsupported runtimes, deprecated APIs, unverified sources.
Prioritize verified security fixes. Do not publish sensitive data. Before
sending package inventories to third-party advisory services, explain what is
shared and request approval where required.

## Installed skills/plugins
Inspect relevant agent capabilities only when authorized. Record name, agent,
scope, path, source, version (where available), verifiable latest version,
compatibility, provenance, changes/security concerns, and recommendation.
Never infer versions from timestamps, overwrite user-created skills, or expose
private config. Companions (Cloudflare Security Audit, Plannotator, Context7,
CodeGraph) are tracked separately with their upstream commit/version and license
— see `integrations/`.

## Update report
| Component | Current Version | Latest Available | Latest Compatible | Type | Risk | Recommendation |
Include outdated count, critical/security updates, major/minor/patch counts,
deprecated/EOL items, unverifiable items, with sources.

## Controlled workflow
Before: check Git status, preserve uncommitted changes, check constraints,
review migration guides, verify compatibility, establish recovery strategy,
identify required tests. Use the project's existing package manager. Never
blindly upgrade all deps; never install unapproved or global/OS/production
updates without separate authorization.
After: verify manifests and lockfiles, run relevant tests/builds/lint/type
checks/security checks, confirm tests are real and fail on regression
(`test-authenticity.md`), test critical workflows, inspect diffs, report actual
results. On failure, stop that sequence and explain.
