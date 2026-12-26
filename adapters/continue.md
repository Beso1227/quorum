# Adapter: Continue

Canonical methodology: [`SKILL.md`](../SKILL.md). This adapter only maps it to
this host; it defines no separate engineering method.

## Native mechanism
Continue uses project `.continue/` configuration and rules blocks; it is an open-source IDE extension.

## Skill / instruction location
`.continue/` rules and configuration in the project — confirm against current Continue docs.

## Activation
Recommendation-based: add a Quorum routing rule; automatic skill selection depends on host version.

## Installation
Install with `npx @bhany_24/quorum --agent continue ...`. The installer shows the
exact destination in its review step before writing anything. Where the host
has no documented skill directory, a clearly labeled generic fallback is used;
confirm that path against this host's current documentation before accepting.

## Verification status
**Unverified** on this host/version. No implicit activation or path is claimed
as tested. Record real results in
[`docs/compatibility-matrix.md`](../docs/compatibility-matrix.md).
