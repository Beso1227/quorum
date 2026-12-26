# Adapter: Goose

Canonical methodology: [`SKILL.md`](../SKILL.md). This adapter only maps it to
this host; it defines no separate engineering method.

## Native mechanism
Goose is an open-source extensible coding agent with project hint files.

## Skill / instruction location
`.goosehints` or equivalent — confirm against current Goose docs.

## Activation
Recommendation-based.

## Installation
Install with `npx @bhany_24/quorum --agent goose ...`. The installer shows the
exact destination in its review step before writing anything. Where the host
has no documented skill directory, a clearly labeled generic fallback is used;
confirm that path against this host's current documentation before accepting.

## Verification status
**Unverified** on this host/version. No implicit activation or path is claimed
as tested. Record real results in
[`docs/compatibility-matrix.md`](../docs/compatibility-matrix.md).
