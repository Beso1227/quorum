# Adapter: Kiro (AWS)

Canonical methodology: [`SKILL.md`](../SKILL.md). This adapter only maps it to
this host; it defines no separate engineering method.

## Native mechanism
Kiro uses steering files and hooks in the project to carry persistent instructions.

## Skill / instruction location
`.kiro/steering/` and related project config — confirm against current Kiro docs.

## Activation
Recommendation-based: steering files are loaded automatically; skill invocation itself must be verified.

## Installation
Install with `npx @beso1227/quorum --agent kiro ...`. The installer shows the
exact destination in its review step before writing anything. Where the host
has no documented skill directory, a clearly labeled generic fallback is used;
confirm that path against this host's current documentation before accepting.

## Verification status
**Unverified** on this host/version. No implicit activation or path is claimed
as tested. Record real results in
[`docs/compatibility-matrix.md`](../docs/compatibility-matrix.md).
