## Quorum skill management

**Skill management:** for any request to install, uninstall, update, remove, list, inspect, restore, back up, enable/disable, scan, or configure any skill or the skill router, load the `quorum-skill-manager` skill and use the installed manager CLI. Never edit skill folders or routing files directly.

**Skill routing:** installed skills live in the Quorum vault. Before specialized or non-trivial work, or when the user names a skill, find fitting candidates with {{ROUTER_METHOD}} using a short task summary (no code or secrets), pick at most one candidate yourself, and read only its `SKILL.md` from the vault. If nothing fits, continue normally.

<!-- quorum-rules:owned -->
