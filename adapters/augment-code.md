# Adapter: Augment Code (Auggie)

Canonical methodology: [`SKILL.md`](../SKILL.md). This adapter only maps it to
this host; it defines no separate engineering method.

## Native mechanism
Augment Code provides a coding agent and CLI with project rules.

## Skill / instruction location
Project rules location (commonly `.augment/rules/`) — confirm against current Augment docs.

## Activation
Recommendation-based.

## Installation
Install with `npx @beso1227/quorum --agent augment-code ...`. The installer shows the
exact destination in its review step before writing anything. Where the host
has no documented skill directory, a clearly labeled generic fallback is used;
confirm that path against this host's current documentation before accepting.

## Verification status
**Unverified** on this host/version. No implicit activation or path is claimed
as tested. Record real results in
[`docs/compatibility-matrix.md`](../docs/compatibility-matrix.md).
