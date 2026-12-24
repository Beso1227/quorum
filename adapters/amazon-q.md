# Adapter: Amazon Q Developer

Canonical methodology: [`SKILL.md`](../SKILL.md). This adapter only maps it to
this host; it defines no separate engineering method.

## Native mechanism
Amazon Q Developer uses project rules files and CLI/IDE configuration.

## Skill / instruction location
`.amazonq/rules/` or equivalent project rules location — confirm against current Amazon Q docs.

## Activation
Recommendation-based; verify whether implicit rules activation is supported.

## Installation
Install with `npx @beso1227/quorum --agent amazon-q ...`. The installer shows the
exact destination in its review step before writing anything. Where the host
has no documented skill directory, a clearly labeled generic fallback is used;
confirm that path against this host's current documentation before accepting.

## Verification status
**Unverified** on this host/version. No implicit activation or path is claimed
as tested. Record real results in
[`docs/compatibility-matrix.md`](../docs/compatibility-matrix.md).
