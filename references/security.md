# Security (Quorum native methodology)

The official Cloudflare Security Audit skill is the dedicated security
specialist. See `integrations/cloudflare-security-audit.md` for when and how to
invoke it. This reference is the fallback and the coordination layer; it does
not reimplement Cloudflare's advanced workflows.

## Division of responsibilities
Quorum decides whether security is in scope, coordinates the
investigation, receives findings, links them into the central report, folds
recommendations into the plan, tracks approved fixes, and organizes
verification. Cloudflare Security Audit performs the deep security
investigation when installed and supported.

## When Cloudflare skill is unavailable
Inform the user, offer the official installation instructions, and continue
with this native methodology where possible. Never claim the companion was used.

## Native review scope
Secrets and their handling, access controls, encryption, sensitive data, input
validation, trust boundaries, authN/authZ, dependency vulnerabilities, error
handling that leaks data, and security-relevant configuration. Run focused
guidance for focused questions; do not launch an expensive full audit for a
small question.

## Execution isolation
Treat the target as potentially untrusted. Prefer a disposable container/VM
for intensive testing. For target-controlled code execution require an
OS-enforced sandbox: read-only repo input, separate writable scratch, restricted
or disabled network, sanitized environment, no host credentials, no home
directory access, resource limits, isolated test data, separated outputs. Do
not execute target-controlled builds/tests/fuzzers/browsers outside the
documented safe boundary when the companion requires it.

If isolation is unavailable: continue source-level review, mark
execution-dependent findings as requiring validation, do not claim
reproduction, and offer a safe verification procedure.

Never scan or attack production, external targets, shared infrastructure, or
real accounts without separate, appropriate authorization.

## Reporting
Place verified findings in report section 5, clearly attributing any that came
from the Cloudflare companion. Never weaken or duplicate its workflow. Respect
its modes: guidance, unit review, diff review, full audit, threat model. Follow
its current upstream rules on workflow selection, delegation, approval,
read-only review, independent verification, classification, evidence, output
validation, and sandboxing.
