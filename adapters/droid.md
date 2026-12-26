# Adapter: Droid (Factory)

Canonical methodology: [`SKILL.md`](../SKILL.md). This adapter only maps it to
this host; it defines no separate engineering method.

## Native mechanism
Droid is Factory's coding agent with project configuration.

## Skill / instruction location
Project configuration location (commonly `.factory/`) — confirm against current Factory docs.

## Activation
Manual / recommendation-based.

## Installation
Install with `npx @bhany_24/quorum --agent droid ...`. The installer shows the
exact destination in its review step before writing anything. Where the host
has no documented skill directory, a clearly labeled generic fallback is used;
confirm that path against this host's current documentation before accepting.

## Verification status
**Unverified** on this host/version. No implicit activation or path is claimed
as tested. Record real results in
[`docs/compatibility-matrix.md`](../docs/compatibility-matrix.md).
