# Adapter: CodeBuff

Canonical methodology: [`SKILL.md`](../SKILL.md). This adapter only maps it to
this host; it defines no separate engineering method.

## Native mechanism
CodeBuff is a coding agent with repository instruction files.

## Skill / instruction location
Repository instruction file (commonly `CODEBUFF.md`) — confirm against current CodeBuff docs.

## Activation
Manual / recommendation-based.

## Installation
Install with `npx @bhany_24/quorum --agent codebuff ...`. The installer shows the
exact destination in its review step before writing anything. Where the host
has no documented skill directory, a clearly labeled generic fallback is used;
confirm that path against this host's current documentation before accepting.

## Verification status
**Unverified** on this host/version. No implicit activation or path is claimed
as tested. Record real results in
[`docs/compatibility-matrix.md`](../docs/compatibility-matrix.md).
