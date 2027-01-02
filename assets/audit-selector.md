# Audit selector (present at the start of every new audit)

Keep scope selection short and progressive. Never dump the full subarea
catalog into one question, and never ask one single-choice question per area.
Full Project Audit is an explicit option, never the default. Nothing starts
until the user confirms.

## Rendering rules

- **Structured question tool with multi-select** (e.g. OpenCode `question`
  tool): ask Step 1 first. If the user picks specific areas, ask Step 2 with
  `multiple: true` so several categories can be selected before pressing Next
  once. Then **always** ask Step 3 — never skip it, and never start the audit
  after Step 2. Only skip Step 3 when the user chose Full Project Audit.
- **Single-choice-only question tool**: do not pass the catalog as options.
  Show the compact text fallback below in chat and accept comma-separated
  numbers such as `3,7`.
- **No question tool**: use the compact text fallback.
- Keep option labels short (1–5 words); put detail in the option description.
- Never ask for categories the user did not select.
- Picking categories in Step 2 is not confirmation to start. Echo the exact
  final scope (selected categories plus either "all subareas" or the exact
  subareas picked in Step 3) and count, wait for the user's confirmation,
  write the Scope Ledger (`assets/scope-ledger-template.md`), then proceed.

## Step 1 — Mode (single-select, 2 options)

Question: "What should Quorum examine?"
Header: "Audit scope"

| Option | Description |
|---|---|
| Full Project Audit | Examine every applicable dimension of the discovered product. |
| Select specific audit areas | Pick one or more categories next. |

## Step 2 — Categories (multi-select, 8 options)

Only when the user chose "Select specific audit areas".

Question: "Which areas should the audit cover? Select all that apply."
Header: "Audit categories"
`multiple: true`

| Option | Description |
|---|---|
| Product & Business | Product functionality, business logic, workflows, readiness. |
| UI & UX | Visual design, usability, design systems, frontend, responsive, accessibility. |
| Engineering | Architecture, code quality, backend, APIs, database, security, reliability, repository hygiene and settings, testing (real vs performative tests), performance, scalability. |
| Platforms | Windows, Linux, macOS, Android, iOS, cross-platform, embedded, packaging. |
| Infrastructure | Hosting, cloud, networking, containers, CI/CD, deployment, monitoring, DR. |
| SEO & Growth | SEO, AEO, GEO, AI discoverability, voice, ASO, social, CRO, analytics. |
| Maintenance & Updates | Dependencies, packages, frameworks, SDKs, runtimes, tools, agent skills, plugins, MCP, images, CI deps, deprecated tech, security updates. |
| Other | Documentation, developer experience, localization, privacy, licensing, compliance, custom. |

If the host limits options per question, split Step 2 into two multi-select
questions: Product & Business / UI & UX / Engineering / Platforms, then
Infrastructure / SEO & Growth / Maintenance & Updates / Other.

## Step 3 — Exact scope within the selected categories (single-select, 2 options)

REQUIRED whenever the user chose specific areas in Step 2 — never skip it,
even if the user has not asked to narrow anything. Ask it immediately after
Step 2, before any discovery, investigation, or "Begin audit?" confirmation.

Question: "You selected <categories>. Audit all subareas of those categories,
or pick exactly which subareas?"
Header: "Fine-tune subareas"

| Option | Description |
|---|---|
| Audit all subareas of selected categories | Include every subarea of each selected category (Recommended). |
| Pick exact subareas | Choose specific subareas next, only within the categories already selected. |

If the user picks "Pick exact subareas", ask one multi-select question per
selected category (never for a category the user did not select) using the
subarea catalog in `references/audit-selection.md` (split a large category such
as Maintenance & Updates into smaller groups if the host limits option count).

After Step 3 (and any exact-subarea picks), echo the exact final scope and ask
"Begin audit? [y/N]". Do not investigate until the user confirms.

## Compact text fallback (single-choice-only tools or plain chat)

Show this instead of the full catalog:

```text
QUORUM — AUDIT SCOPE
[1] FULL PROJECT AUDIT — every applicable dimension
[2] SELECT SPECIFIC AUDIT AREAS — choose categories below (multi-select)

[2a] Product & Business    [2b] UI & UX         [2c] Engineering
[2d] Platforms             [2e] Infrastructure  [2f] SEO & Growth
[2g] Maintenance & Updates [2h] Other

Reply with "full", category numbers (e.g. 2c,2g), or a custom objective.
Nothing starts until you confirm.
```

Then do NOT start and do NOT jump straight to "Begin audit?". First run Step 3
in text form for the categories just picked: list only those categories'
subareas (from `references/audit-selection.md`) plus an "all subareas" choice,
and let the user reply "all" or the exact subareas they want. Only then echo
the exact final scope (for example, "Selected: Engineering (security, testing)
— 1 category, 2 subareas"), ask "Begin audit? [y/N]", and write the Scope
Ledger on confirmation. If the user replied "full", skip Step 3 and go
straight to the echo + confirmation. The custom objective is optional.
Excluded areas are Out of Scope, never scored 0.
