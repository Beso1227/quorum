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

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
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
    "~/"*) DEST="$HOME/${DEST#\~/}" ;;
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
legacy_siblings() {
  local d="$1" parent name
  case "$d" in
    */quorum) parent="${d%/quorum}" ;;
    *) return 0 ;;
  esac
  for name in project-counsel councilprime; do
    [ -d "$parent/$name" ] && printf '%s\n' "$parent/$name"
  done
  return 0
}
add_target_with_legacy() {
  local legacy
  add_target "$1"
  while IFS= read -r legacy; do
    if [ -n "$legacy" ]; then add_target "$legacy"; fi
  done <<< "$(legacy_siblings "$1")"
  return 0
}
is_quorum_dir() {
  local d="$1"
  [ -f "$d/SKILL.md" ] && grep -Eq '^name:[[:space:]]*(quorum|project-counsel|councilprime)' "$d/SKILL.md" 2>/dev/null
}
if [ -n "$DEST" ]; then
  add_target_with_legacy "$DEST"
else
  for row in "${AGENTS[@]}"; do
    id="${row%%|*}"; base="${row#*|}"
    if [ -n "$AGENT" ] && [ "$AGENT" != "$id" ]; then continue; fi
    add_target_with_legacy "$(dest_for "$id" "$base")"
  done

  # Generic fallback ids (including any unlisted CLI agent).
  if [ -n "$AGENT" ] && ! is_catalog_agent "$AGENT" && [[ "$AGENT" =~ ^[a-z0-9][a-z0-9._-]*$ ]]; then
    if [ "$SCOPE" = "global" ]; then
      add_target_with_legacy "$HOME/.config/$AGENT/skills/quorum"
    else
      add_target_with_legacy "$PROJECT/.agents/$AGENT/quorum"
    fi
  fi

  # Any agent installed via the generic fallback (extra or custom ids), plus
  # legacy old-name installs left by earlier releases.
  if [ -z "$AGENT" ]; then
    if [ "$SCOPE" != "local" ]; then
      shopt -s nullglob
      for d in "$HOME"/.config/*/skills/quorum "$HOME"/.config/*/skills/project-counsel "$HOME"/.config/*/skills/councilprime; do add_target "$d"; done
      shopt -u nullglob
    fi
    if [ "$SCOPE" != "global" ]; then
      shopt -s nullglob
      for d in "$PROJECT"/.agents/*/quorum "$PROJECT"/.agents/*/project-counsel "$PROJECT"/.agents/*/councilprime; do add_target "$d"; done
      shopt -u nullglob
    fi
  fi
fi

if [ ${#targets[@]} -eq 0 ]; then log "No Quorum installation found."; exit 0; fi

log "Will remove (Quorum-owned only):"
for d in "${targets[@]}"; do log "  - $d"; done
if [ "$YES" -ne 1 ]; then
  read -r -p "Remove these directories? [y/N] " ans
  case "$ans" in y|Y|yes|YES) ;; *) log "Cancelled."; exit 0 ;; esac
fi

for d in "${targets[@]}"; do
  # Only remove if it looks like ours (Quorum or a legacy old-name install).
  if is_quorum_dir "$d"; then
    rm -rf "$d" && log "Removed: $d"
    case "$d" in
      */.codex/skills/quorum|*/.codex/skills/project-counsel|*/.codex/skills/councilprime)
        adir="$(dirname "$(dirname "$d")")/agents"
        marker="$adir/.quorum-managed-openai-yaml"
        lmarker="$adir/.pc-managed-openai-yaml"
        cmarker="$adir/.cp-managed-openai-yaml"
        if [ -f "$marker" ] || [ -f "$lmarker" ] || [ -f "$cmarker" ]; then
          rm -f "$adir/openai.yaml" "$marker" "$lmarker" "$cmarker"
          log "Removed managed config: $adir/openai.yaml"
        fi ;;
    esac
  else err "Refusing to remove unrecognized directory: $d"; fi
done

log "Companions are managed separately (Plannotator, Cloudflare Security Audit)."
log "Uninstall complete."
exit 0
