import { REPO_BLOB } from "./utils";

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

export interface NavLink {
  href: string;
  label: string;
}

export const NAV_LINKS: NavLink[] = [
  {
    "href": "#method",
    "label": "Method"
  },
  {
    "href": "#scoring",
    "label": "Scoring"
  },
  {
    "href": "#agents",
    "label": "Agents"
  },
];

/* ------------------------------------------------------------------ */
/* Stats                                                               */
/* ------------------------------------------------------------------ */

export interface Stat {
  value: number;
  suffix?: string;
  prefix?: string;
  label: string;
  detail: string;
}

export const STATS: Stat[] = [
  {
    "value": 34,
    "label": "Agent adapters",
    "detail": "33 named agents + a generic fallback"
  },
  {
    "value": 6,
    "label": "Engineering pillars",
    "detail": "Scored 0–10 with cited evidence"
  },
  {
    "value": 5,
    "label": "Pipeline stages",
    "detail": "Scope, Audit, Plan, Build and Verify"
  },
  {
    "value": 12,
    "label": "Report sections",
    "detail": "Findings, evidence, scores and next steps"
  }
];

/* ------------------------------------------------------------------ */
/* Pipeline                                                            */
/* ------------------------------------------------------------------ */

export type StageId = "scope" | "audit" | "plan" | "build" | "verify";

export interface Stage {
  id: StageId;
  num: string;
  tab: string;
  title: string;
  summary: string;
  gate: string;
  readOnly: boolean;
  points: string[];
}

export const STAGES: Stage[] = [
  {
    "id": "scope",
    "num": "00",
    "tab": "Scope",
    "title": "You choose what gets reviewed.",
    "summary": "Every audit starts with one quick picker: review the full product, or choose from eight categories and narrow the areas you care about. Your choices are saved to a Scope Ledger, so nothing is reviewed by accident.",
    "gate": "Scope confirmed?",
    "readOnly": true,
    "points": [
      "Full project audit or any of 8 categories",
      "Excluded areas are never scored zero",
      "Scope Ledger records exactly what you asked for"
    ]
  },
  {
    "id": "audit",
    "num": "01",
    "tab": "Audit",
    "title": "A read-only deep dive.",
    "summary": "Specialist reviewers inspect everything in scope, check each finding against cited evidence, give it a stable ID and score the six engineering pillars. Nothing is installed, updated or refactored.",
    "gate": "Want a plan?",
    "readOnly": true,
    "points": [
      "Specialist reviewers — every finding cited and labelled Verified, Suspected, Unknown, Not Applicable or Out of Scope",
      "Q-F IDs, 6-pillar scores and a 12-section report",
      "Zero files changed, zero installs"
    ]
  },
  {
    "id": "plan",
    "num": "02",
    "tab": "Plan",
    "title": "A clear plan you approve first.",
    "summary": "Every task comes with its goal, affected files, dependencies, risk, acceptance criteria, tests and rollback — shown visually in Plannotator or delivered as Markdown.",
    "gate": "Approve the build?",
    "readOnly": true,
    "points": [
      "Task IDs (Q-P, Q-T, Q-U) with dependencies",
      "Risks, tests, rollback and target versions spelled out",
      "Still no changes to your project"
    ]
  },
  {
    "id": "build",
    "num": "03",
    "tab": "Build",
    "title": "Only the work you approved.",
    "summary": "Your agent implements approved tasks in dependency order, writes real tests (red-before-green where practical), checks its own work and reports every deviation. No unapproved commits, pushes, deploys or migrations.",
    "gate": "Mandatory re-audit",
    "readOnly": false,
    "points": [
      "Approved tasks done in dependency order",
      "Real tests that fail on regression — deviations reported",
      "No unapproved commits, pushes, deploys or migrations"
    ]
  },
  {
    "id": "verify",
    "num": "04",
    "tab": "Verify",
    "title": "Proof, not promises.",
    "summary": "Affected areas are reviewed again, compared with the baseline and rescored. Changing code isn't proof a fix worked — a clear before-and-after report is.",
    "gate": "Optional knowledge saving — consent only, never secrets",
    "readOnly": true,
    "points": [
      "Before-and-after scores for affected pillars",
      "Regression checks plus test-authenticity revert/mutation proof",
      "Optional knowledge saving — never secrets"
    ]
  }
];

/* ------------------------------------------------------------------ */
/* Pillars                                                             */
/* ------------------------------------------------------------------ */

export interface Pillar {
  id: string;
  name: string;
  short: string;
  description: string;
  /** Illustrative band on the canonical 0–10 scale (never a measured score). */
  band: string;
  bandLabel: string;
  /** Band midpoint, used only to size the illustrative chart geometry. */
  example: number;
}

export const PILLARS: Pillar[] = [
  {
    "id": "architecture",
    "name": "Architecture & Modularity",
    "short": "Architecture",
    "description": "How well the pieces fit together — clear boundaries, low coupling and a shape that suits the problem.",
    "example": 7.5,
    "band": "7–8",
    "bandLabel": "Strong"
  },
  {
    "id": "quality",
    "name": "Code Quality & Maintainability",
    "short": "Code quality",
    "description": "Readable, consistent code without duplication or dead weight — and how safe the next change feels.",
    "example": 7.5,
    "band": "7–8",
    "bandLabel": "Strong"
  },
  {
    "id": "security",
    "name": "Security & Data Integrity",
    "short": "Security",
    "description": "Auth, input handling, secrets, data flow, dependency risk and how far a breach could spread.",
    "example": 5.5,
    "band": "5–6",
    "bandLabel": "Functional"
  },
  {
    "id": "reliability",
    "name": "Reliability & Error Handling",
    "short": "Reliability",
    "description": "What happens when things go wrong: failure modes, recovery, visibility and alerting.",
    "example": 7.5,
    "band": "7–8",
    "bandLabel": "Strong"
  },
  {
    "id": "testing",
    "name": "Testing & CI/CD",
    "short": "Testing",
    "description": "Real tests that can actually fail, a healthy pipeline and proof that changes are safe to ship — generic or always-passing tests count as missing coverage.",
    "example": 5.5,
    "band": "5–6",
    "bandLabel": "Functional"
  },
  {
    "id": "performance",
    "name": "Performance & Developer Experience",
    "short": "Performance",
    "description": "Runtime cost, build speed, clear tooling and fast day-to-day feedback loops.",
    "example": 7.5,
    "band": "7–8",
    "bandLabel": "Strong"
  }
];

export const SEPARATE_VERDICTS: string[] = [
  "Product",
  "UI/UX",
  "Discoverability",
  "Update health",
  "Security posture",
  "Platform",
  "Operational readiness"
];

/* ------------------------------------------------------------------ */
/* Agents                                                              */
/* ------------------------------------------------------------------ */

export interface Agent {
  id: string;
  name: string;
  level: "Automatic candidate" | "Recommendation-based" | "Manual" | "Depends on host";
}

export const AGENTS: Agent[] = [
  {
    "id": "opencode",
    "name": "OpenCode",
    "level": "Automatic candidate"
  },
  {
    "id": "codex",
    "name": "Codex",
    "level": "Automatic candidate"
  },
  {
    "id": "claude-code",
    "name": "Claude Code",
    "level": "Automatic candidate"
  },
  {
    "id": "cursor",
    "name": "Cursor",
    "level": "Recommendation-based"
  },
  {
    "id": "windsurf",
    "name": "Windsurf",
    "level": "Recommendation-based"
  },
  {
    "id": "gemini-cli",
    "name": "Gemini CLI",
    "level": "Recommendation-based"
  },
  {
    "id": "github-copilot",
    "name": "GitHub Copilot",
    "level": "Recommendation-based"
  },
  {
    "id": "cline",
    "name": "Cline",
    "level": "Recommendation-based"
  },
  {
    "id": "roo-code",
    "name": "Roo Code",
    "level": "Recommendation-based"
  },
  {
    "id": "continue",
    "name": "Continue",
    "level": "Recommendation-based"
  },
  {
    "id": "amazon-q",
    "name": "Amazon Q",
    "level": "Recommendation-based"
  },
  {
    "id": "kiro",
    "name": "Kiro",
    "level": "Recommendation-based"
  },
  {
    "id": "augment-code",
    "name": "Augment Code",
    "level": "Recommendation-based"
  },
  {
    "id": "goose",
    "name": "Goose",
    "level": "Recommendation-based"
  },
  {
    "id": "aider",
    "name": "Aider",
    "level": "Manual"
  },
  {
    "id": "sourcegraph-cody",
    "name": "Sourcegraph Cody",
    "level": "Manual"
  },
  {
    "id": "tabnine",
    "name": "Tabnine",
    "level": "Manual"
  },
  {
    "id": "jetbrains-junie",
    "name": "JetBrains Junie",
    "level": "Manual"
  },
  {
    "id": "trae",
    "name": "Trae",
    "level": "Manual"
  },
  {
    "id": "qwen-code",
    "name": "Qwen Code",
    "level": "Manual"
  },
  {
    "id": "openhands",
    "name": "OpenHands",
    "level": "Manual"
  },
  {
    "id": "devin",
    "name": "Devin",
    "level": "Manual"
  },
  {
    "id": "zed",
    "name": "Zed",
    "level": "Manual"
  },
  {
    "id": "void",
    "name": "Void",
    "level": "Manual"
  },
  {
    "id": "kilo-code",
    "name": "Kilo Code",
    "level": "Manual"
  },
  {
    "id": "crush",
    "name": "Crush",
    "level": "Manual"
  },
  {
    "id": "amp",
    "name": "Amp",
    "level": "Manual"
  },
  {
    "id": "droid",
    "name": "Droid",
    "level": "Manual"
  },
  {
    "id": "replit",
    "name": "Replit",
    "level": "Manual"
  },
  {
    "id": "antigravity",
    "name": "Antigravity",
    "level": "Manual"
  },
  {
    "id": "codebuddy",
    "name": "CodeBuddy",
    "level": "Manual"
  },
  {
    "id": "iflow-cli",
    "name": "iFlow CLI",
    "level": "Manual"
  },
  {
    "id": "codebuff",
    "name": "CodeBuff",
    "level": "Manual"
  },
  {
    "id": "generic",
    "name": "Any other CLI agent",
    "level": "Depends on host"
  }
];

export const AGENT_IDS: string[] = [
  "opencode",
  "codex",
  "claude-code",
  "cursor",
  "windsurf",
  "gemini-cli",
  "github-copilot",
  "cline",
  "roo-code",
  "continue",
  "amazon-q",
  "kiro",
  "augment-code",
  "goose",
  "aider",
  "sourcegraph-cody",
  "tabnine",
  "jetbrains-junie",
  "trae",
  "qwen-code",
  "openhands",
  "devin",
  "zed",
  "void",
  "kilo-code",
  "crush",
  "amp",
  "droid",
  "replit",
  "antigravity",
  "codebuddy",
  "iflow-cli",
  "codebuff",
  "generic"
];

export const PROJECT_TYPES: string[] = [
  "Web",
  "SaaS",
  "Desktop",
  "Mobile",
  "Games",
  "Libraries",
  "Compilers",
  "Firmware",
  "Embedded",
  "ML / AI agents",
  "Data",
  "Blockchain",
  "Databases",
  "Infra / DevOps",
  "Monorepos",
  "Polyglot",
  "Legacy",
  "Research",
  "Unknown future categories"
];

export const TOP_AGENT_NAMES: string[] = [
  "OpenCode",
  "Claude Code",
  "Codex",
  "Cursor",
  "Windsurf",
  "Gemini CLI",
  "GitHub Copilot",
  "Cline",
  "Roo Code",
  "Kiro",
  "Aider",
  "Continue",
  "Zed",
  "Amazon Q",
  "Goose"
];

/* ------------------------------------------------------------------ */
/* Install                                                             */
/* ------------------------------------------------------------------ */

export const AGENT_INSTALL_PROMPT = `Install this: npx @bhany_24/quorum.`;

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */

export interface Faq {
  q: string;
  a: string;
}

export const FAQS: Faq[] = [
  {
    "q": "Does loading the skill start an audit?",
    "a": "No. Loading it starts nothing and authorizes nothing. When you ask for an audit or maintenance check without choosing a scope, Quorum shows a quick scope picker — the full product or any of eight categories — and waits for your answer."
  },
  {
    "q": "Will it change my code without permission?",
    "a": "Never. Audit and Plan are strictly read-only: no installs, updates or refactors. Code is only changed in Build, after you approve a specific task plan, and a mandatory re-audit measures the result against the baseline afterwards."
  },
  {
    "q": "Does it really run a board of specialists?",
    "a": "Yes — when your host supports subagents. When it doesn't, the specialists review one after another. Quorum never claims subagents ran when they didn't, and it only convenes the specialists your chosen scope needs."
  },
  {
    "q": "How are the scores calculated?",
    "a": "Each applicable engineering pillar is scored from 0 to 10, with citations. The overall score is the average of the applicable pillars only — anything you excluded is never scored zero. Product, UI/UX, discoverability, update health, security posture, platform and operational readiness get their own separate verdicts."
  },
  {
    "q": "Can I install Quorum from npm?",
    "a": "Yes. Install it with npx @bhany_24/quorum. You can also install straight from GitHub with npx --yes --allow-git=all github:Beso1227/quorum, or clone the repository and run npx . from the clone."
  },
  {
    "q": "Does Quorum manage installed skills?",
    "a": "Yes. Quorum ships a pro local skill manager CLI that discovers and manages skills in place across global, project-local, and custom skill roots, with native-first defaults: disable/enable by renaming SKILL.md, inspect, search, audit, backed-up removal, and optional git-based add/update. Setup writes generated routing blocks into each detected agent's instructions file so matching skills auto-recall at session start; installs are SkillSpector-gated and hash-verified (skills with CLIs get managed shims), `find` searches skills.sh, and the unified `check` health-checks skills, MCPs, plugins, runtime, and scanner in one report. An opt-in local vault at ~/.quorum/skill-vault keeps adopted skills, snapshots, and catalog.md for deterministic local search; in one measured comparison of isolated OpenCode profiles with 180 vaulted skills (opencode/hy4-flash-free, 3 runs per prompt), the always-on prompt fell from 18,746 to 6,653 prompt tokens (-64.5%) and loading a vaulted skill used 44,910 vs 58,889 total prompt tokens (-23.7%). These are example measurements, not a general guarantee - the README links to the method and reproduction script."
  },
  {
    "q": "Does it work with my coding agent?",
    "a": "It supports 33 named agents plus a generic fallback that accepts any lowercase CLI agent id and an explicit --dest path. Activation levels vary by host, and automatic activation is marked unverified until a real host test is recorded in the compatibility matrix."
  },
  {
    "q": "Can I choose exactly what gets reviewed?",
    "a": "Yes. Every new audit starts with a quick picker: the Full Project Audit or specific areas from eight categories, optionally narrowed to subcategories. Excluded areas are marked Out of Scope, never scored zero, and your choices are recorded in a Scope Ledger."
  },
  {
    "q": "Which kinds of projects does it work on?",
    "a": "Quorum discovers the stack first instead of assuming one. It works on web and SaaS apps, desktop and mobile software, libraries, firmware, embedded and ML projects, monorepos and legacy codebases. Irrelevant expectations are never imposed, and anything it can't verify is called out rather than guessed."
  },
  {
    "q": "What do the evidence labels mean?",
    "a": "Every finding uses one label: Verified, Suspected, Unknown, Not Applicable or Out of Scope. Verified means it is backed by captured command output or an exact file, line or manifest reference; reasoning alone is labelled Suspected. Only Verified findings drive scores and plans."
  },
  {
    "q": "What happens if I don't approve the plan?",
    "a": "Nothing happens to your code. The read-only report and plan are delivered, and you can stop there, ask for plan changes or approve specific tasks. Build starts only after that approval, and a mandatory re-audit checks the result against the baseline afterwards."
  },
  {
    "q": "Does it store my source code or secrets?",
    "a": "Quorum stores no secrets, tokens, keys or private configuration, and it never copies full source files into persistent memory. Saving project knowledge is opt-in: when you consent, it keeps summaries, paths, findings, scores and verification history in a per-project store you can ask to clear. Quorum has no account or hosted service of its own — it runs inside your agent, so your host's data and model policies still apply."
  },
  {
    "q": "Is there anything to pay for?",
    "a": "Quorum is free and open source under the MIT license. There is no paid tier, seat or hosted subscription. You only need a coding agent you already use; any model or subscription costs come from that agent's provider, not from Quorum."
  },
  {
    "q": "How do updates and uninstalls work?",
    "a": "Installed copies are static snapshots: there is no background updater and the skill never modifies itself. Updates happen only when you run them — the fastest way is to ask your agent to run quorum-update, which compares your installed versions against npm and updates via npm when you're behind. Quorum is actively maintained and new features land regularly, so updating is how you get them. The installer keeps the last three backups per install path, and --rollback restores the previous one. --uninstall removes Quorum-owned files for the scope and agent you choose, leaving your project and companion integrations alone."
  },
  {
    "q": "Will my installed skills actually get used by my agent?",
    "a": "Yes — that is the routing block's job. Agents only advertise skill names and descriptions; loading a skill is the model's choice, so installed skills often go unused. Quorum generates routing into each detected agent's global instructions file (AGENTS.md, CLAUDE.md, and equivalents) mandating that the matching skill loads first on every relevant task, re-scanned whenever the task pivots, with a completion gate before any done claim. Skills marked disable-model-invocation: true are listed as never-auto-select and only load when you invoke them explicitly."
  },
  {
    "q": "Does it replace my tests or security scanner?",
    "a": "No. Quorum complements your tests, linters and scanners rather than replacing them. It scans test suites for generic, self-fulfilling, assertion-free, skipped or always-passing tests and counts them as missing coverage, then ties each finding to evidence and turns approved work into real tested changes. Findings that depend on execution are marked for validation unless an OS-enforced sandbox is available, and it never claims a result it did not reproduce."
  }
];

/* ------------------------------------------------------------------ */
/* Footer                                                              */
/* ------------------------------------------------------------------ */

export interface FooterColumn {
  title: string;
  links: { label: string; href: string }[];
}

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    "title": "Product",
    "links": [
      {
        "label": "How it works",
        "href": "#method"
      },
      {
        "label": "Honest scoring",
        "href": "#scoring"
      },
      {
        "label": "Agent support",
        "href": "#agents"
      },
      {
        "label": "FAQ",
        "href": "/faq/"
      }
    ]
  },
  {
    "title": "Documentation",
    "links": [
      {
        "label": "README",
        "href": `${REPO_BLOB}/README.md`
      },
      {
        "label": "Architecture",
        "href": `${REPO_BLOB}/docs/architecture.md`
      },
      {
        "label": "Installation guide",
        "href": `${REPO_BLOB}/docs/installation.md`
      },
      {
        "label": "Skill manager & measured impact",
        "href": `${REPO_BLOB}/docs/skill-manager.md`
      },
      {
        "label": "Compatibility matrix",
        "href": `${REPO_BLOB}/docs/compatibility-matrix.md`
      },
      {
        "label": "Changelog",
        "href": `${REPO_BLOB}/CHANGELOG.md`
      }
    ]
  },
  {
    "title": "Project",
    "links": [
      {
        "label": "Contributing",
        "href": `${REPO_BLOB}/CONTRIBUTING.md`
      },
      {
        "label": "Code of Conduct",
        "href": `${REPO_BLOB}/CODE_OF_CONDUCT.md`
      },
      {
        "label": "Security policy",
        "href": `${REPO_BLOB}/SECURITY.md`
      },
      {
        "label": "MIT License",
        "href": `${REPO_BLOB}/LICENSE`
      }
    ]
  }
];
