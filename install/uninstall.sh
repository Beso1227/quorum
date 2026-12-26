#!/usr/bin/env bash
# Quorum — safe uninstaller (Linux / macOS / Git Bash / WSL)
# Removes only Quorum-owned files. Never deletes shared parent dirs,
# user-managed skills, or unrelated configuration. Companions are separate.
set -euo pipefail

# Re-exec under bash when launched via `sh uninstall.sh` (bashisms below).
if [ -z "${BASH_VERSION:-}" ]; then
  exec bash "$0" "$@"
fi

if [ -z "${HOME:-}" ]; then
  if [ -n "${USERPROFILE:-}" ]; then
    HOME="$USERPROFILE"
  else
    HOME="$(cd ~ 2>/dev/null && pwd || true)"
  fi
fi
[ -n "${HOME:-}" ] || { printf '[Quorum] ERROR: HOME is not set\n' >&2; exit 1; }
export HOME

SCOPE="local"; AGENT=""; DEST=""; PROJECT="$PWD"; YES=0
while [ $# -gt 0 ]; do
  case "$1" in
    --local) SCOPE="local"; shift ;;
    --global) SCOPE="global"; shift ;;
    --agent) [ $# -ge 2 ] || { printf '[Quorum] ERROR: --agent requires a value\n' >&2; exit 1; }; AGENT="$2"; shift 2 ;;
    --dest) [ $# -ge 2 ] || { printf '[Quorum] ERROR: --dest requires a value\n' >&2; exit 1; }; DEST="$2"; shift 2 ;;
    --project) [ $# -ge 2 ] || { printf '[Quorum] ERROR: --project requires a value\n' >&2; exit 1; }; PROJECT="$2"; shift 2 ;;
    --yes) YES=1; shift ;;
    *) shift ;;
  esac
done
if [ -n "$DEST" ]; then
  case "$DEST" in
    \~/*) DEST="$HOME/${DEST#\~/}" ;;
  esac
  case "$DEST" in
    /*|[A-Za-z]:[\\/]*) ;;
    *) DEST="$PWD/$DEST" ;;
  esac
  while [ "${DEST%/}" != "$DEST" ] && [ "$DEST" != "/" ]; do DEST="${DEST%/}"; done
fi

log(){ printf '[Quorum] %s\n' "$*"; }
err(){ printf '[Quorum] ERROR: %s\n' "$*" >&2; }

AGENTS=(
  "opencode|$HOME/.config/opencode/skills"
  "codex|$HOME/.codex/skills"
  "claude-code|$HOME/.claude/skills"
  "cursor|$HOME/.cursor/rules"
  "windsurf|$HOME/.windsurf/rules"
  "gemini-cli|$HOME/.gemini/skills"
  "github-copilot|$HOME/.config/github-copilot/skills"
  "cline|$HOME/.cline/rules"
  "roo-code|$HOME/.roo/rules"
)

is_catalog_agent(){ for row in "${AGENTS[@]}"; do [ "${row%%|*}" = "$1" ] && return 0; done; return 1; }

dest_for(){
  local id="$1" base="$2"
  if [ "$SCOPE" = "global" ]; then printf '%s/quorum' "$base"; return; fi
  case "$id" in
    opencode) printf '%s/.opencode/skills/quorum' "$PROJECT" ;;
    codex) printf '%s/.codex/skills/quorum' "$PROJECT" ;;
    claude-code) printf '%s/.claude/skills/quorum' "$PROJECT" ;;
    cursor) printf '%s/.cursor/rules/quorum' "$PROJECT" ;;
    windsurf) printf '%s/.windsurf/rules/quorum' "$PROJECT" ;;
    gemini-cli) printf '%s/.gemini/skills/quorum' "$PROJECT" ;;
    github-copilot) printf '%s/.github/skills/quorum' "$PROJECT" ;;
    cline) printf '%s/.cline/rules/quorum' "$PROJECT" ;;
    roo-code) printf '%s/.roo/rules/quorum' "$PROJECT" ;;
    *) printf '%s/.agents/%s/quorum' "$PROJECT" "$id" ;;
  esac
}

log "QUORUM — UNINSTALL"
targets=()
add_target() {
  local d="$1" existing
  [ -e "$d" ] || return 0
  for existing in ${targets[@]+"${targets[@]}"}; do [ "$existing" = "$d" ] && return 0; done
  targets+=("$d")
}
is_quorum_dir() {
  local d="$1"
  [ -f "$d/SKILL.md" ] && grep -Eq '^name:[[:space:]]*quorum[[:space:]]*$' "$d/SKILL.md" 2>/dev/null
}
if [ -n "$DEST" ]; then
  add_target "$DEST"
else
  for row in "${AGENTS[@]}"; do
    id="${row%%|*}"; base="${row#*|}"
    if [ -n "$AGENT" ] && [ "$AGENT" != "$id" ]; then continue; fi
    add_target "$(dest_for "$id" "$base")"
  done

  # Generic fallback ids (including any unlisted CLI agent).
  if [ -n "$AGENT" ] && ! is_catalog_agent "$AGENT" && [[ "$AGENT" =~ ^[a-z0-9][a-z0-9._-]*$ ]]; then
    if [ "$SCOPE" = "global" ]; then
      add_target "$HOME/.config/$AGENT/skills/quorum"
    else
      add_target "$PROJECT/.agents/$AGENT/quorum"
    fi
  fi

  # Any agent installed via the generic fallback (extra or custom ids).
  if [ -z "$AGENT" ]; then
    if [ "$SCOPE" != "local" ]; then
      shopt -s nullglob
      for d in "$HOME"/.config/*/skills/quorum; do add_target "$d"; done
      shopt -u nullglob
    fi
    if [ "$SCOPE" != "global" ]; then
      shopt -s nullglob
      for d in "$PROJECT"/.agents/*/quorum; do add_target "$d"; done
      shopt -u nullglob
    fi
  fi
fi

# Remove only owned skills manager runtime files; keep skill-vault and user skills.
remove_skills_runtime() {
  local qhome="${QUORUM_HOME:-$HOME/.quorum}"
  local removed=0 bin rt
  bin="$qhome/bin/quorum-skills.js"
  rt="$qhome/lib/quorum-skills"
  if command -v node >/dev/null 2>&1 && [ -f "$bin" ]; then
    if node "$bin" runtime remove --yes >/dev/null 2>&1; then removed=1; fi
  fi
  if [ "$removed" -ne 1 ]; then
    if [ -f "$bin" ] && grep -q 'quorum-skills-runtime:owned' "$bin" 2>/dev/null; then
      rm -f "$bin"; removed=1
    fi
    if [ -d "$rt" ]; then
      while IFS= read -r -d '' f; do
        if grep -qE 'quorum-skills-runtime:owned|quorum-skill-router-plugin:owned|quorum-skill-router-agent:owned|quorum-skill-manager:owned|quorum-rules:owned|quorum-fallback-router:owned' "$f" 2>/dev/null; then
          rm -f "$f"; removed=1
        fi
      done < <(find "$rt" -type f -print0 2>/dev/null || true)
      rmdir "$rt/skills" "$rt/host" "$rt" 2>/dev/null || true
    fi
    rmdir "$qhome/lib" "$qhome/bin" 2>/dev/null || true
  fi
  if [ "$removed" -eq 1 ]; then log "Removed owned skills manager runtime (skill vault and user skills kept)."; fi
}

if [ ${#targets[@]} -eq 0 ]; then
  remove_skills_runtime
  log "No Quorum installation found."; exit 0
fi

log "Will remove (Quorum-owned only):"
for d in "${targets[@]}"; do log "  - $d"; done
if [ "$YES" -ne 1 ]; then
  read -r -p "Remove these directories? [y/N] " ans
  case "$ans" in y|Y|yes|YES) ;; *) log "Cancelled."; exit 0 ;; esac
fi

for d in "${targets[@]}"; do
  # Only remove if it looks like ours (Quorum).
  if is_quorum_dir "$d"; then
    rm -rf "$d" && log "Removed: $d"
    case "$d" in
      */.codex/skills/quorum)
        adir="$(dirname "$(dirname "$d")")/agents"
        marker="$adir/.quorum-managed-openai-yaml"
        if [ -f "$marker" ]; then
          rm -f "$adir/openai.yaml" "$marker"
          log "Removed managed config: $adir/openai.yaml"
        fi ;;
    esac
  else err "Refusing to remove unrecognized directory: $d"; fi
done

remove_skills_runtime
log "Companions are managed separately (Plannotator, Cloudflare Security Audit, Context7, CodeGraph)."
log "Uninstall complete."
exit 0
