# Integration: CodeGraph (optional companion)

- Official repository: https://github.com/colbymchenry/codegraph
- Documentation: https://colbymchenry.github.io/codegraph/
- Package: `@colbymchenry/codegraph` (CLI `codegraph`)
- License: MIT

CodeGraph is an **independent, optional local code-intelligence companion**. It
builds a per-project `.codegraph/` index and exposes code exploration through
MCP tools or the `codegraph` CLI (`codegraph explore`, callers, files, and
related queries). Quorum remains the source of truth for findings, evidence
labels, scoring, and gates.

## When to use

- A project has a `.codegraph/` index and the host exposes CodeGraph tools.
- Mapping architecture, call paths, blast radius, or locating symbols.
- Before broad grep/read exploration on an indexed repository.

## How to use (only when installed and configured)

1. Confirm the index exists (`.codegraph/` at the project root) and that the
   host actually exposes CodeGraph tools or the `codegraph` CLI.
2. Prefer the CodeGraph MCP explore tool when available; otherwise use
   `codegraph explore` or other documented CLI queries.
3. Treat graph output as evidence, but re-read files flagged stale before
   relying on them. Treat missing or unindexed results as inconclusive, not
   proof of absence.
4. If the host or index is unavailable, continue with built-in search/read
   tools. Never claim CodeGraph was used when only grep/read ran. Indexing is
   the user's decision; never run `codegraph init` on an unindexed project
   silently.

## If unavailable

Continue with built-in search and read tools. Do not install, configure MCP,
or build an index without the user's decision.

## Installation and provenance

Official setup is upstream: install the CLI, wire agents with its documented
setup, and run `codegraph init` per project when the user chooses to index.
The Quorum installer only prints that official guidance. It never silently
downloads or executes CodeGraph, edits agent/MCP configuration, or indexes
the project. Preserve user configuration and record upstream source,
version/commit, and MIT license when auditing updates.
