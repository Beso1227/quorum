# Adapter: CodeBuddy

Canonical methodology: [`SKILL.md`](../SKILL.md). This adapter only maps it to
this host; it defines no separate engineering method.

## Native mechanism
CodeBuddy is an AI coding assistant with project rules support.

## Skill / instruction location
Project rules location (commonly `.codebuddy/`) — confirm against current CodeBuddy docs.

## Activation
Manual / recommendation-based.

## Installation
Install with `npx @bhany_24/quorum --agent codebuddy ...`. The installer shows the
exact destination in its review step before writing anything. Where the host
has no documented skill directory, a clearly labeled generic fallback is used;
confirm that path against this host's current documentation before accepting.

## Verification status
**Unverified** on this host/version. No implicit activation or path is claimed
as tested. Record real results in
[`docs/compatibility-matrix.md`](../docs/compatibility-matrix.md).
