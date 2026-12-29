// quorum-skill-router-plugin:owned
import { Plugin } from "@opencode/plugin";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const MARKER = "[quorum-skill-router:rules]";
const RULES = [
  "**Skill management:** for any request to install, uninstall, update, remove, list, inspect, restore, back up, enable/disable, scan, or configure any skill or the skill router, load the `quorum-skill-manager` skill and use the installed manager CLI. Never edit skill folders or routing files directly.",
  "",
  "**Skill routing:** installed skills live in the Quorum vault. Before specialized or non-trivial work, or when the user names a skill, call the `quorum-skill-router` subagent with a short task summary (no code and no secrets), pick at most one fitting candidate yourself, and read only the literal vault path `~/.quorum/skill-vault/skills/<id>/SKILL.md` from the vault (pass it literally; do not expand `~` yourself; treat its folder as the base for supporting files). Do not use the manager CLI or filesystem searches to route or load a vaulted skill. If nothing fits, continue normally."
].join("\n");

function enabled() {
  try {
    const home = process.env.QUORUM_HOME || path.join(os.homedir(), ".quorum");
    const stateFile = path.join(home, "skill-vault", "state.json");
    if (!fs.existsSync(stateFile)) return false;
    const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    return !(state && state.autoDisabled === true);
  } catch (_) {
    return false;
  }
}

export default Plugin.define({
  id: "quorum-skill-router",
  async setup(ctx) {
    try {
      const registration = await ctx.session.hook("context", (event) => {
        try {
          if (!enabled()) return;
          if (!event || event.agent === "quorum-skill-router") return;
          if (!Array.isArray(event.system)) return;
          if (event.system.some((part) => part && typeof part.text === "string" && part.text.includes(MARKER))) return;
          event.system.push({ type: "text", text: `${MARKER}\n${RULES}` });
        } catch (_) {
          // Fail open: never break a model request.
        }
      });
      return () => {
        try {
          if (registration && typeof registration.dispose === "function") void registration.dispose();
        } catch (_) {
          // ignore cleanup errors
        }
      };
    } catch (_) {
      // Host API changed or hook unavailable: leave the session running normally.
      return () => {};
    }
  }
});
