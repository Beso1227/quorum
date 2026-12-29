# Compatibility matrix

Honest status. "Verified" requires an actual test result on the named host and
version. This product ships with static verification only, so host activation
statuses below are **unverified** by default until someone runs
[`tests/README.md`](../tests/README.md) section 2 and records the outcome.

Full policy and rationale: [`docs/agent-support.md`](agent-support.md).

| Agent | Activation mechanism | Level | Cloudflare | Plannotator | Verification |
|---|---|---|---|---|---|
| OpenCode | SKILL.md description | Automatic candidate | Documented upstream | Host-dependent | Unverified |
| OpenAI Codex | `agents/openai.yaml`, implicit invocation | Automatic candidate | Documented upstream | Verify | Unverified |
| Claude Code | Description-based skill activation | Automatic candidate | Documented upstream | Documented | Unverified |
| Cursor | Rules / skills | Recommendation-based | Unverified | Unverified | Unverified |
| Windsurf | Rules | Recommendation-based | Unverified | Unverified | Unverified |
| Gemini CLI | Extension / context | Recommendation-based | Unverified | Unverified | Unverified |
| GitHub Copilot | Custom instructions / agent | Recommendation-based | Unverified | Unverified | Unverified |
| Cline | Rules / instructions | Recommendation-based | Unverified | Unverified | Unverified |
| Roo Code | Custom modes / rules | Recommendation-based | Unverified | Unverified | Unverified |
| Aider | Project instruction files | Manual | Unverified | Unverified | Unverified |
| Continue | `.continue/` rules | Recommendation-based | Unverified | Unverified | Unverified |
| Sourcegraph Cody | Repo instruction/context files | Manual | Unverified | Unverified | Unverified |
| Tabnine | Project rules | Manual | Unverified | Unverified | Unverified |
| Amazon Q Developer | `.amazonq/rules/` | Recommendation-based | Unverified | Unverified | Unverified |
| JetBrains Junie | Project guidance files | Manual | Unverified | Unverified | Unverified |
| Kiro | `.kiro/steering/` | Recommendation-based | Unverified | Unverified | Unverified |
| Trae | Project rules | Manual | Unverified | Unverified | Unverified |
| Qwen Code | Project context files | Manual | Unverified | Unverified | Unverified |
| Augment Code (Auggie) | Project rules | Recommendation-based | Unverified | Unverified | Unverified |
| OpenHands | Workspace instructions | Manual | Unverified | Unverified | Unverified |
| Devin | Knowledge / playbooks | Manual | Unverified | Unverified | Unverified |
| Goose | `.goosehints` | Recommendation-based | Unverified | Unverified | Unverified |
| Zed | Project context | Manual | Unverified | Unverified | Unverified |
| Void | Project rules | Manual | Unverified | Unverified | Unverified |
| Kilo Code | Rules / modes | Manual | Unverified | Unverified | Unverified |
| Crush | Project context file | Manual | Unverified | Unverified | Unverified |
| Amp | Project instruction file | Manual | Unverified | Unverified | Unverified |
| Droid (Factory) | Project configuration | Manual | Unverified | Unverified | Unverified |
| Replit Agent | Project instructions | Manual | Unverified | Unverified | Unverified |
| Google Antigravity | Project guidance files | Manual | Unverified | Unverified | Unverified |
| CodeBuddy | Project rules | Manual | Unverified | Unverified | Unverified |
| iFlow CLI | Project context files | Manual | Unverified | Unverified | Unverified |
| CodeBuff | Repository instruction file | Manual | Unverified | Unverified | Unverified |
| Any other agent | Generic adapter / labeled fallback | Host-dependent | Unverified | Unverified | Unverified |

## Platform support for installers
- Linux: `install/install.sh` / `install/uninstall.sh` (bash); the Node CLI
  uses `bash` and falls back to PowerShell 7 (`pwsh`) if bash is unavailable.
- macOS: the same bash scripts (compatible with system bash 3.2); the Node CLI
  uses `bash` and falls back to `pwsh` if bash is unavailable.
- Windows: `install/install.ps1` / `install/uninstall.ps1` (Windows PowerShell
  5.1+ and PowerShell 7); the Node CLI prefers `powershell.exe`, then `pwsh`,
  then Git Bash `bash` when available.
- Other OSes: supported when Node.js 22+ and either `bash` or PowerShell 7
  (`pwsh`) are installed; `install.ps1` runs anywhere `pwsh` is available.
- npm delivery: `npx @bhany_24/quorum ...` on Node.js 22+ (Windows, macOS, Linux).
- All 33 named adapters plus the generic fallback are OS-independent Markdown;
  the installers build paths with the host separator and resolve the home
  directory from `USERPROFILE` (Windows) or `HOME` (macOS/Linux).

Automated installer smoke tests run in CI on `ubuntu-latest`, `macos-26`, and
`windows-latest`, plus PowerShell 7 installer smoke on Linux/macOS. Host agent
activation remains **unverified** (see the table above); OS installer support
does not imply a specific agent runtime was tested.

## Legend
- **Verified** — tested on a stated host/version; record version and date.
- **Automatic candidate** — implicit activation is supported by the host's
  documented mechanism, but not tested here.
- **Recommendation-based** — a routing rule exists; selection is not guaranteed.
- **Manual** — a human must select or paste the instructions.
- **Unverified** — no test performed; never claim automatic activation.

## Companion notes
- Cloudflare Security Audit upstream currently documents OpenCode, Claude Code,
  Codex, and Pi/oh-my-pi, with Node.js and Git requirements. Other agents are
  not inferred as supported.
- Plannotator support varies by agent; verify per host.
- Context7 support depends on the host's documented MCP or `ctx7` CLI/skill
  support; verify per host and never infer.
- CodeGraph support depends on the host's documented MCP/CLI support and a
  project-local `.codegraph/` index; verify per host and never infer.

Update this table only with evidence. Never invent integration paths or
activation support.

## Skill management support (Stage 1)

Kept separate from the Quorum methodology activation table above; native-first
is the default. Honest status: fixture tests never upgrade a host; only a
recorded live acceptance run does. Skills are discovered and managed in place
across global, project-local, and custom roots; vault storage is opt-in
(`--vault`).

| Host | Mechanism | Always-on rules | Discovery | Verification |
|---|---|---|---|---|
| OpenCode | Native `quorum-skill-manager` skill by default; opt-in vault storage | None | Native host discovery across global/project/custom roots; local CLI `search` for vault entries | Unverified (pending recorded live acceptance run) |
| Any agent (generic explicit paths) | `--skill-dir`, `--instructions-file` marked block, `--rule-file` owned file | Management block only for explicit user-supplied paths | Native host discovery; local CLI `search` | Unverified |
| Any agent (manual) | Local CLI only | None | Native host discovery; local CLI `search` | Unverified |
