# Adapter: Aider

Canonical methodology: [`SKILL.md`](../SKILL.md). This adapter only maps it to
this host; it defines no separate engineering method.

## Native mechanism
Aider is a terminal-first AI pair programmer. It loads instruction files and configuration from the project root; it has no plugin marketplace.

## Skill / instruction location
Project instruction files (commonly `CONVENTIONS.md`, `.aider.conf.yml`, and any `AGENTS.md`-style file) — confirm against current Aider docs.

## Activation
Manual / recommendation-based: place a short Quorum routing note in the project instruction file. The skill itself is loaded by the coding agent when that note is present.

## Installation
Install with `npx @beso1227/quorum --agent aider ...`. The installer shows the
exact destination in its review step before writing anything. Where the host
has no documented skill directory, a clearly labeled generic fallback is used;
confirm that path against this host's current documentation before accepting.

## Verification status
**Unverified** on this host/version. No implicit activation or path is claimed
as tested. Record real results in
[`docs/compatibility-matrix.md`](../docs/compatibility-matrix.md).
