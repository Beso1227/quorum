# Agent support policy and coverage

## What "supported" means here

An agent is supported when:

1. A thin adapter exists in [`adapters/`](../adapters/) that maps this product's
   canonical methodology (`SKILL.md`) to that host's native mechanism, and
2. The installer can place the skill in a documented location, or — for an
   unlisted host — in an explicitly labeled **generic fallback** location shown
   for review before any file is written.

The adapters never redefine the engineering methodology. There is one source
of truth.

## Honest limit

It is not possible to guarantee support for **literally every agent on the
market**, because new agents appear continuously and many have no documented
skill/instruction mechanism. What this product guarantees is:

- adapters for all widely used coding agents identifiable at this release,
- a [generic adapter](../adapters/generic.md) for any other CLI agent — any
  lowercase id is accepted, and `--dest PATH` installs into that agent's exact
  documented directory when the default layout does not match,
- no invented integration paths — unlisted hosts use a clearly labeled fallback
  that the user reviews before accepting, and
- honest activation levels (automatic / recommendation-based / manual), each
  marked **unverified** until a real test is recorded in the
  [compatibility matrix](compatibility-matrix.md).

## Coverage

| Agent id | Adapter | Mechanism | Activation level | Verified |
|---|---|---|---|---|
| `opencode` | [opencode.md](../adapters/opencode.md) | Model-invoked skill via description | Automatic candidate | Unverified |
| `codex` | [codex.md](../adapters/codex.md) | `agents/openai.yaml`, implicit invocation | Automatic candidate | Unverified |
| `claude-code` | [claude-code.md](../adapters/claude-code.md) | Description-based skill activation | Automatic candidate | Unverified |
| `cursor` | [cursor.md](../adapters/cursor.md) | Rules / skills | Recommendation-based | Unverified |
| `windsurf` | [windsurf.md](../adapters/windsurf.md) | Rules | Recommendation-based | Unverified |
| `gemini-cli` | [gemini-cli.md](../adapters/gemini-cli.md) | Extension / context | Recommendation-based | Unverified |
| `github-copilot` | [github-copilot.md](../adapters/github-copilot.md) | Custom instructions / agent | Recommendation-based | Unverified |
| `cline` | [cline.md](../adapters/cline.md) | Rules / custom instructions | Recommendation-based | Unverified |
| `roo-code` | [roo-code.md](../adapters/roo-code.md) | Custom modes / rules | Recommendation-based | Unverified |
| `aider` | [aider.md](../adapters/aider.md) | Project instruction files | Manual | Unverified |
| `continue` | [continue.md](../adapters/continue.md) | `.continue/` rules | Recommendation-based | Unverified |
| `sourcegraph-cody` | [sourcegraph-cody.md](../adapters/sourcegraph-cody.md) | Repo instruction/context files | Manual | Unverified |
| `tabnine` | [tabnine.md](../adapters/tabnine.md) | Project rules | Manual | Unverified |
| `amazon-q` | [amazon-q.md](../adapters/amazon-q.md) | `.amazonq/rules/` | Recommendation-based | Unverified |
| `jetbrains-junie` | [jetbrains-junie.md](../adapters/jetbrains-junie.md) | Project guidance files | Manual | Unverified |
| `kiro` | [kiro.md](../adapters/kiro.md) | `.kiro/steering/` | Recommendation-based | Unverified |
| `trae` | [trae.md](../adapters/trae.md) | Project rules | Manual | Unverified |
| `qwen-code` | [qwen-code.md](../adapters/qwen-code.md) | Project context files | Manual | Unverified |
| `augment-code` | [augment-code.md](../adapters/augment-code.md) | Project rules | Recommendation-based | Unverified |
| `openhands` | [openhands.md](../adapters/openhands.md) | Workspace instructions | Manual | Unverified |
| `devin` | [devin.md](../adapters/devin.md) | Knowledge / playbooks | Manual | Unverified |
| `goose` | [goose.md](../adapters/goose.md) | `.goosehints` | Recommendation-based | Unverified |
| `zed` | [zed.md](../adapters/zed.md) | Project context | Manual | Unverified |
| `void` | [void.md](../adapters/void.md) | Project rules | Manual | Unverified |
| `kilo-code` | [kilo-code.md](../adapters/kilo-code.md) | Rules / modes | Manual | Unverified |
| `crush` | [crush.md](../adapters/crush.md) | Project context file | Manual | Unverified |
| `amp` | [amp.md](../adapters/amp.md) | Project instruction file | Manual | Unverified |
| `droid` | [droid.md](../adapters/droid.md) | Project configuration | Manual | Unverified |
| `replit` | [replit.md](../adapters/replit.md) | Project instructions | Manual | Unverified |
| `antigravity` | [antigravity.md](../adapters/antigravity.md) | Project guidance files | Manual | Unverified |
| `codebuddy` | [codebuddy.md](../adapters/codebuddy.md) | Project rules | Manual | Unverified |
| `iflow-cli` | [iflow-cli.md](../adapters/iflow-cli.md) | Project context files | Manual | Unverified |
| `codebuff` | [codebuff.md](../adapters/codebuff.md) | Repository instruction file | Manual | Unverified |
| any other agent | [generic.md](../adapters/generic.md) | Documented instruction location or labeled fallback | Depends on host | Unverified |

## Skill management (Stage 1, native-first)

`docs/skill-manager.md` covers the Quorum Skills system. Native-first is the
default: skills stay in global, project-local, and custom host discovery roots
and are managed in place, with only the manager skill installed. Host
mechanism tiers:

| Host | Mechanism | Verification |
|---|---|---|
| `opencode` | Reference adapter: native `quorum-skill-manager` skill by default. Opt-in `--vault` adds vault storage and a `catalog.md` for deterministic local `search`. | Unverified until a recorded live acceptance run |
| Generic explicit adapter | Only user-supplied `--skill-dir`, `--instructions-file` (marked block), `--rule-file` (owned file). No path guessing. | Unverified (fixture tests never upgrade host status) |
| Any other host | Native host discovery, plus manual CLI mode (`node ~/.quorum/bin/quorum-skills.js ...`) and local `search`. | Unverified |

The host rule block (when installed) delivers management guidance as text
only; a model can still ignore it. Nothing provides hard tool-level
enforcement. Vaulted skills lose native `@id` lookup and are loaded by
reading `SKILL.md` from the vault.

## Adding another agent

Create a thin adapter following `adapters/generic.md`, add a row here and in the
compatibility matrix, and add the id to the installer catalog if a documented
destination exists. Keep the adapter short and point to `SKILL.md`.
