---
name: quorum-skill-router
description: Shortlist installed skills from the local vault when the host has no isolated router subagent. Run the local search helper and report up to five candidates for the main agent to choose.
---

# Quorum Skill Router (fallback)

This fallback is for hosts without a verified isolated router. It does not choose
or load skills.

1. Summarize the task in a short query.
2. Run:

```text
node <home>/.quorum/bin/quorum-skills.js search "<short query>" --limit 5
```

3. Present at most five returned candidate lines to the main agent, or say
   `NO_MATCH` if none fit. Never invent IDs, never read a `SKILL.md`, and never
   choose a skill. The main agent chooses and reads only the selected file.

<!-- quorum-fallback-router:owned -->
