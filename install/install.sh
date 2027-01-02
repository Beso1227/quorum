#!/usr/bin/env bash
# Quorum — universal installer (Linux / macOS / Git Bash / WSL)
# Safe by default: previews paths, backs up existing installs, never touches
# unrelated config. Companion installation is user-controlled and uses each
# companion's official documented integration (never silent downloads).
set -euo pipefail

# Re-exec under bash when launched via `sh install.sh` (bashisms below).
if [ -z "${BASH_VERSION:-}" ]; then
  exec bash "$0" "$@"
fi

# HOME is always set on macOS/Linux; fall back to USERPROFILE (Git Bash) or ~.
if [ -z "${HOME:-}" ]; then
  if [ -n "${USERPROFILE:-}" ]; then
    HOME="$USERPROFILE"
  else
    HOME="$(if cd ~ 2>/dev/null; then pwd; fi)"
  fi
fi
[ -n "${HOME:-}" ] || { printf '[Quorum] ERROR: HOME is not set\n' >&2; exit 1; }
export HOME

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION="$(tr -d '[:space:]' < "$SRC/VERSION")"

# ---- logging ---------------------------------------------------------------
log()  { printf '[Quorum] %s\n' "$*"; }
warn() { printf '[Quorum] WARNING: %s\n' "$*" >&2; }
err()  { printf '[Quorum] ERROR: %s\n' "$*" >&2; }
die()  { err "$*"; exit 1; }
hr()   { printf '────────────────────────────────────────────\n'; }

# ---- arguments -------------------------------------------------------------
SCOPE=""; AGENT=""; DEST=""; ALL=0; PROJECT="$PWD"; COMPANIONS=""; ASSUME_YES=0
UPDATE=0; UNINSTALL=0; HELP=0
STATUS=0; CHECK_UPDATE=0; ROLLBACK=0; OFFLINE=0
while [ $# -gt 0 ]; do
  case "$1" in
    --local)     SCOPE="local"; shift ;;
    --global)    SCOPE="global"; shift ;;
    --agent)     [ $# -ge 2 ] || { err "--agent requires a value"; exit 1; }; AGENT="$2"; shift 2 ;;
    --dest)      [ $# -ge 2 ] || { err "--dest requires a value"; exit 1; }; DEST="$2"; shift 2 ;;
    --all)       ALL=1; shift ;;
    --project)   [ $# -ge 2 ] || { err "--project requires a value"; exit 1; }; PROJECT="$2"; shift 2 ;;
    --companions) [ $# -ge 2 ] || { err "--companions requires a value"; exit 1; }; COMPANIONS="$2"; shift 2 ;;
    --yes)       ASSUME_YES=1; shift ;;
    --update)    UPDATE=1; shift ;;
    --uninstall) UNINSTALL=1; shift ;;
    --status)    STATUS=1; shift ;;
    --check-update) CHECK_UPDATE=1; shift ;;
    --rollback)  ROLLBACK=1; shift ;;
    --offline)   OFFLINE=1; shift ;;
    --help|-h)   HELP=1; shift ;;
    *) warn "Unknown option: $1"; shift ;;
  esac
done

if [ "$HELP" -eq 1 ]; then
  cat <<EOF
Quorum installer v$VERSION

Usage: install.sh [options]
  --local              Install into the current project only
  --global             Install into the global user location
  --agent NAME         Target one agent (see supported list below; any
                       lowercase CLI agent id is accepted via generic fallback)
  --dest PATH          Custom install directory for any CLI agent (requires
                       --agent NAME; overrides the computed destination)
  --all                Target all detected supported agents
  --project PATH       Project directory for local installs (default: cwd)
  --companions LIST    plannotator | cloudflare | context7 | codegraph |
                       both | all | none | existing, or a comma-separated
                       list (both = Plannotator + Cloudflare; all = all four)
  --yes                Non-interactive: accept detected defaults
  --update             Back up, then reinstall (keeps the last 3 backups)
  --status             Show installed versions/paths and latest available
  --check-update       Compare installed vs latest available (exit 10 if update available)
  --rollback           Restore the most recent backup for selected agent(s)
  --offline            With --status/--check-update: skip the latest-version check
  --uninstall          Remove Quorum-owned files (see uninstall.sh)
  --help               Show this help

Supported agents (documented destinations):
  opencode codex claude-code cursor windsurf gemini-cli
  github-copilot cline roo-code

Also supported: aider continue sourcegraph-cody tabnine amazon-q
jetbrains-junie kiro trae qwen-code augment-code openhands devin goose zed
void kilo-code crush amp droid replit antigravity codebuddy iflow-cli codebuff
Any other simple id uses a clearly labeled generic fallback path shown for
review. See docs/agent-support.md.

All destinations follow each agent's documented skill/rules convention and
are shown for review before any file is written. Companion installs print
official instructions; nothing is downloaded or executed silently.
EOF
  exit 0
fi

if [ "$UNINSTALL" -eq 1 ]; then
  uargs=()
  [ -n "$SCOPE" ] && uargs+=("--$SCOPE")
  [ -n "$AGENT" ] && uargs+=("--agent" "$AGENT")
  [ -n "$DEST" ] && uargs+=("--dest" "$DEST")
  [ -n "$PROJECT" ] && uargs+=("--project" "$PROJECT")
  [ "$ASSUME_YES" -eq 1 ] && uargs+=("--yes")
  exec "$BASH" "$SRC/install/uninstall.sh" ${uargs[@]+"${uargs[@]}"}
fi

# ---- agent catalog ---------------------------------------------------------
# Destinations follow documented conventions. Verify against current agent docs;
# override with --project for local installs. Each entry: id|display|global_base
AGENTS=(
  "opencode|OpenCode|$HOME/.config/opencode/skills"
  "codex|OpenAI Codex|$HOME/.codex/skills"
  "claude-code|Claude Code|$HOME/.claude/skills"
  "cursor|Cursor|$HOME/.cursor/rules"
  "windsurf|Windsurf|$HOME/.windsurf/rules"
  "gemini-cli|Gemini CLI|$HOME/.gemini/skills"
  "github-copilot|GitHub Copilot|$HOME/.config/github-copilot/skills"
  "cline|Cline|$HOME/.cline/rules"
  "roo-code|Roo Code|$HOME/.roo/rules"
)

# Broad coverage. Each entry: id|detection-command (best effort). For any id
# not in AGENTS, a clearly labeled generic fallback path is used and shown in
# the review step. Never claim a documented path without verifying it.
EXTRA_AGENTS=(
  "aider|aider"
  "continue|continue"
  "sourcegraph-cody|cody"
  "tabnine|tabnine"
  "amazon-q|q"
  "jetbrains-junie|junie"
  "kiro|kiro"
  "trae|trae"
  "qwen-code|qwen"
  "augment-code|auggie"
  "openhands|openhands"
  "devin|devin"
  "goose|goose"
  "zed|zed"
  "void|void"
  "kilo-code|kilo"
  "crush|crush"
  "amp|amp"
  "droid|droid"
  "replit|replit"
  "antigravity|antigravity"
  "codebuddy|codebuddy"
  "iflow-cli|iflow"
  "codebuff|codebuff"
)

# Resolve an external command on PATH (ignores shell keywords/builtins such as
# `continue`), including .exe/.cmd/.bat shims under Git Bash.
has_cmd() {
  type -P "$1" >/dev/null 2>&1 && return 0
  if [ "${OS:-}" = "Windows_NT" ]; then
    local ext
    for ext in .exe .cmd .bat; do
      type -P "$1$ext" >/dev/null 2>&1 && return 0
    done
  fi
  return 1
}

detect_agents() {
  local out=""
  for row in "${AGENTS[@]}"; do
    local id="${row%%|*}"
    case "$id" in
      opencode)   { has_cmd opencode || [ -d "$HOME/.config/opencode" ] || [ -d "$HOME/.opencode" ]; } && out="$out $id" ;;
      codex)      { has_cmd codex || [ -d "$HOME/.codex" ]; } && out="$out $id" ;;
      claude-code){ has_cmd claude || [ -d "$HOME/.claude" ]; } && out="$out $id" ;;
      cursor)     { has_cmd cursor || [ -d "$HOME/.cursor" ]; } && out="$out $id" ;;
      windsurf)   [ -d "$HOME/.windsurf" ] && out="$out $id" ;;
      gemini-cli) { has_cmd gemini || [ -d "$HOME/.gemini" ]; } && out="$out $id" ;;
      github-copilot) { has_cmd copilot || [ -d "$HOME/.config/github-copilot" ]; } && out="$out $id" ;;
      cline)      [ -d "$HOME/.cline" ] && out="$out $id" ;;
      roo-code)   [ -d "$HOME/.roo" ] && out="$out $id" ;;
    esac
  done
  for row in "${EXTRA_AGENTS[@]}"; do
    local id="${row%%|*}" cmd="${row##*|}"
    has_cmd "$cmd" && out="$out $id"
  done
  printf '%s' "$out"
}

display_for() {
  local id="$1" rest
  for row in "${AGENTS[@]}"; do
    [ "${row%%|*}" = "$id" ] && { rest="${row#*|}"; printf '%s' "${rest%%|*}"; return; }
  done
  printf '%s' "$id"
}
global_base() {
  local id="$1"
  for row in "${AGENTS[@]}"; do [ "${row%%|*}" = "$id" ] && { printf '%s' "${row##*|}"; return; }; done
  printf '%s/.config/%s/skills' "$HOME" "$id"
}

local_dest_for() {
  local id="$1"
  # Project-local: agent-specific skill/rules folder under the project.
  case "$id" in
    opencode)   printf '%s/.opencode/skills/quorum' "$PROJECT" ;;
    codex)      printf '%s/.codex/skills/quorum' "$PROJECT" ;;
    claude-code)printf '%s/.claude/skills/quorum' "$PROJECT" ;;
    cursor)     printf '%s/.cursor/rules/quorum' "$PROJECT" ;;
    windsurf)   printf '%s/.windsurf/rules/quorum' "$PROJECT" ;;
    gemini-cli) printf '%s/.gemini/skills/quorum' "$PROJECT" ;;
    github-copilot) printf '%s/.github/skills/quorum' "$PROJECT" ;;
    cline)      printf '%s/.cline/rules/quorum' "$PROJECT" ;;
    roo-code)   printf '%s/.roo/rules/quorum' "$PROJECT" ;;
    *)          printf '%s/.agents/%s/quorum' "$PROJECT" "$id" ;;
  esac
}

dest_for() {
  local id="$1"
  if [ -n "$DEST" ]; then printf '%s' "$DEST"; return; fi
  if [ "$SCOPE" = "global" ]; then
    printf '%s/quorum' "$(global_base "$id")"
  else
    local_dest_for "$id"
  fi
}

# Any existing directory may only be replaced/removed when its SKILL.md is ours.
is_quorum_dir() {
  local d="$1"
  [ -f "$d/SKILL.md" ] && grep -Eq '^name:[[:space:]]*quorum[[:space:]]*$' "$d/SKILL.md" 2>/dev/null
}

is_catalog_agent() {
  for row in "${AGENTS[@]}"; do [ "${row%%|*}" = "$1" ] && return 0; done
  for row in "${EXTRA_AGENTS[@]}"; do [ "${row%%|*}" = "$1" ] && return 0; done
  return 1
}
valid_agent() {
  for row in "${AGENTS[@]}"; do [ "${row%%|*}" = "$1" ] && return 0; done
  for row in "${EXTRA_AGENTS[@]}"; do [ "${row%%|*}" = "$1" ] && return 0; done
  [[ "$1" =~ ^[a-z0-9][a-z0-9._-]*$ ]] && return 0
  return 1
}

# ---- custom destination normalization / validation --------------------------
if [ -n "$DEST" ]; then
  case "$DEST" in
    \~/*) DEST="$HOME/${DEST#\~/}" ;;
  esac
  case "$DEST" in
    /*|[A-Za-z]:[\\/]*) ;;
    *) DEST="$PWD/$DEST" ;;
  esac
  while [ "${DEST%/}" != "$DEST" ] && [ "$DEST" != "/" ]; do DEST="${DEST%/}"; done
  [ "$ALL" -eq 0 ] || die "--dest cannot be combined with --all"
  [ -n "$AGENT" ] || die "--dest requires --agent NAME"
fi

# ---- update system helpers --------------------------------------------------
manifest_version() {
  local f="$1/.quorum-manifest.json"
  [ -f "$f" ] || return 0
  sed -n 's/^[[:space:]]*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$f" | head -n 1
}

write_manifest() {
  local id="$1" dest="$2" ts origin
  ts="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  origin="$(printf '%s' "$SRC" | sed 's/\\/\\\\/g; s/"/\\"/g')"
  cat > "$dest/.quorum-manifest.json" <<EOF
{
  "product": "quorum",
  "version": "$VERSION",
  "installed_at": "$ts",
  "scope": "$SCOPE",
  "agent": "$id",
  "origin": "$origin"
}
EOF
}

backup_root() {
  printf '%s/.quorum/backups' "$HOME"
}

dest_key() {
  # Stable per-destination key so backups live outside agent skill dirs.
  local id="$1" dest="$2" hash=""
  if command -v sha256sum >/dev/null 2>&1; then
    hash="$(printf '%s' "$dest" | sha256sum | cut -d' ' -f1)"
  elif command -v shasum >/dev/null 2>&1; then
    hash="$(printf '%s' "$dest" | shasum -a 256 | cut -d' ' -f1)"
  elif command -v openssl >/dev/null 2>&1; then
    hash="$(printf '%s' "$dest" | openssl dgst -sha256 | awk '{print $NF}')"
  else
    hash="$(printf '%s' "$dest" | cksum | awk '{print $1}')"
  fi
  printf '%s-%s-%s' "$id" "$SCOPE" "${hash:0:12}"
}

backups_for() {
  # Usage: backups_for <agent-id> <dest>. Newest backup first.
  local id="$1" dest="$2" dir baks=()
  dir="$(backup_root)/$(dest_key "$id" "$dest")"
  [ -d "$dir" ] || return 0
  shopt -s nullglob
  baks=("$dir"/*)
  shopt -u nullglob
  [ ${#baks[@]} -eq 0 ] && return 0
  ls -1dt "${baks[@]}" 2>/dev/null || true
}

prune_backups() {
  # Usage: prune_backups <agent-id> <dest> [keep]
  local id="$1" dest="$2" keep="${3:-3}" i=0 b
  while IFS= read -r b; do
    [ -n "$b" ] || continue
    i=$((i + 1))
    if [ "$i" -gt "$keep" ]; then
      rm -rf "$b" && log "  Pruned old backup: $b"
    fi
  done <<< "$(backups_for "$id" "$dest")"
}

github_latest_version() {
  local v=""
  if command -v curl >/dev/null 2>&1; then
    v="$(curl -fsSL --max-time 8 https://raw.githubusercontent.com/Beso1227/quorum/main/VERSION 2>/dev/null | tr -d '[:space:]' || true)"
  elif command -v wget >/dev/null 2>&1; then
    v="$(wget -qO- --timeout=8 https://raw.githubusercontent.com/Beso1227/quorum/main/VERSION 2>/dev/null | tr -d '[:space:]' || true)"
  fi
  if [[ "$v" =~ ^[0-9]+\.[0-9]+\.[0-9]+([-+][0-9A-Za-z.-]+)?$ ]]; then
    printf '%s' "$v"
    return 0
  fi
  return 1
}

npm_latest_version() {
  command -v npm >/dev/null 2>&1 || return 1
  local v repo
  v="$(npm view quorum version --fetch-timeout=5000 --fetch-retries=0 2>/dev/null | tr -d '[:space:]' || true)"
  [ -n "$v" ] || return 1
  # Only trust the npm package when it actually belongs to this repository.
  # The bare `quorum` name is currently held by an unrelated package.
  repo="$(npm view quorum repository.url --fetch-timeout=5000 --fetch-retries=0 2>/dev/null | tr -d '\r\n' || true)"
  case "$repo" in
    *Beso1227/quorum*) printf '%s' "$v"; return 0 ;;
  esac
  return 1
}

latest_version() {
  local v
  v="$(github_latest_version || true)"
  if [ -n "$v" ]; then printf '%s' "$v"; return 0; fi
  v="$(npm_latest_version || true)"
  if [ -n "$v" ]; then printf '%s' "$v"; return 0; fi
  return 1
}

add_install() {
  local s="$1" id="$2" d="$3" existing
  [ -d "$d" ] || return 0
  for existing in ${INSTALLS[@]+"${INSTALLS[@]}"}; do
    [ "${existing##*|}" = "$d" ] && return 0
  done
  INSTALLS+=("$s|$id|$d")
}

collect_installs() {
  # Usage: collect_installs all|global|local [agent-id]
  local want_scope="$1" want_agent="$2" row id d
  INSTALLS=()
  if [ -n "$DEST" ]; then
    # --dest overrides every computed destination: exactly one target.
    add_install "${SCOPE:-local}" "$want_agent" "$DEST"
    return 0
  fi
  if [ "$want_scope" != "local" ]; then
    for row in "${AGENTS[@]}"; do
      id="${row%%|*}"
      [ -z "$want_agent" ] || [ "$want_agent" = "$id" ] || continue
      add_install global "$id" "$(global_base "$id")/quorum"
    done
    for row in "${EXTRA_AGENTS[@]}"; do
      id="${row%%|*}"
      [ -z "$want_agent" ] || [ "$want_agent" = "$id" ] || continue
      add_install global "$id" "$HOME/.config/$id/skills/quorum"
    done
    if [ -z "$want_agent" ]; then
      shopt -s nullglob
      for d in "$HOME"/.config/*/skills/quorum; do
        id="${d#"$HOME"/.config/}"; id="${id%%/*}"
        add_install global "$id" "$d"
      done
      shopt -u nullglob
    fi
  fi
  if [ "$want_scope" != "global" ]; then
    for row in "${AGENTS[@]}"; do
      id="${row%%|*}"
      [ -z "$want_agent" ] || [ "$want_agent" = "$id" ] || continue
      add_install local "$id" "$(local_dest_for "$id")"
    done
    for row in "${EXTRA_AGENTS[@]}"; do
      id="${row%%|*}"
      [ -z "$want_agent" ] || [ "$want_agent" = "$id" ] || continue
      add_install local "$id" "$(local_dest_for "$id")"
    done
    if [ -z "$want_agent" ]; then
      shopt -s nullglob
      for d in "$PROJECT"/.agents/*/quorum; do
        id="${d#"$PROJECT"/.agents/}"; id="${id%%/*}"
        add_install local "$id" "$d"
      done
      shopt -u nullglob
    fi
  fi
  if [ -n "$want_agent" ] && ! is_catalog_agent "$want_agent"; then
    # Arbitrary/custom agent ids use the generic fallback destinations.
    if [ "$want_scope" != "local" ]; then
      add_install global "$want_agent" "$HOME/.config/$want_agent/skills/quorum"
    fi
    if [ "$want_scope" != "global" ]; then
      add_install local "$want_agent" "$(local_dest_for "$want_agent")"
    fi
  fi
}

# ---- status / check-update / rollback (no installation changes) ------------
if [ "$STATUS" -eq 1 ]; then
  hr
  log "QUORUM — STATUS (CLI v$VERSION)"
  hr
  collect_installs "${SCOPE:-all}" "$AGENT"
  latest=""
  if [ "$OFFLINE" -eq 0 ]; then latest="$(latest_version || true)"; fi
  if [ ${#INSTALLS[@]} -eq 0 ]; then
    log "No Quorum installations found."
  else
    for row in "${INSTALLS[@]}"; do
      s="${row%%|*}"; rest="${row#*|}"; id="${rest%%|*}"; d="${rest#*|}"
      v="$(manifest_version "$d")"
      note=""
      if [ -z "$v" ]; then
        v="unknown (pre-manifest install; reinstall with --update)"
      elif [ -n "$latest" ]; then
        if [ "$v" = "$latest" ]; then note=" [up to date]"; else note=" [update available: $latest]"; fi
      fi
      log "  $s  $id  v$v  $d$note"
    done
  fi
  if [ "$OFFLINE" -eq 1 ]; then
    log "Latest available: skipped (--offline)"
  elif [ -n "$latest" ]; then
    log "Latest available: $latest"
  else
    log "Latest available: unavailable (offline or could not reach GitHub/npm)"
  fi
  exit 0
fi

if [ "$CHECK_UPDATE" -eq 1 ]; then
  hr
  log "QUORUM — CHECK FOR UPDATES"
  hr
  collect_installs "${SCOPE:-all}" "$AGENT"
  if [ ${#INSTALLS[@]} -eq 0 ]; then
    log "No Quorum installations found."
    exit 0
  fi
  latest="$(latest_version || true)"
  if [ -z "$latest" ]; then
    err "Could not determine latest available version (offline or could not reach GitHub/npm)."
    exit 1
  fi
  pending=0
  for row in "${INSTALLS[@]}"; do
    rest="${row#*|}"; d="${rest#*|}"
    v="$(manifest_version "$d")"
    if [ -z "$v" ]; then
      log "  $d: installed version unknown (reinstall with --update) — update recommended"
      pending=1
    elif [ "$v" = "$latest" ]; then
      log "  $d: installed $v, latest $latest — up to date"
    else
      log "  $d: installed $v, latest $latest — update available"
      pending=1
    fi
  done
  if [ "$pending" -eq 1 ]; then
    log "Update with: npx --yes --allow-git=all github:Beso1227/quorum --update --yes"
    exit 10
  fi
  log "All installations are up to date."
  exit 0
fi

if [ "$ROLLBACK" -eq 1 ]; then
  hr
  log "QUORUM — ROLLBACK"
  hr
  TARGETS=""
  if [ "$ALL" -eq 1 ]; then
    TARGETS="$(detect_agents)"
  elif [ -n "$AGENT" ]; then
    valid_agent "$AGENT" || die "Unsupported agent: $AGENT"
    TARGETS=" $AGENT"
  elif [ "$ASSUME_YES" -eq 1 ]; then
    TARGETS="$(detect_agents)"
  else
    read -r -p "Agent id(s) to roll back (space separated): " TARGETS
    if [ -z "$SCOPE" ]; then
      read -r -p "Scope [1] Project-Local  [2] Global: " c
      [ "$c" = "2" ] && SCOPE="global" || SCOPE="local"
    fi
  fi
  [ -z "$SCOPE" ] && SCOPE="local"
  [ -z "$TARGETS" ] && die "No agents selected"
  for id in $TARGETS; do
    valid_agent "$id" || { warn "Skipping unsupported agent: $id"; continue; }
    dest="$(dest_for "$id")"
    bak="$(backups_for "$id" "$dest" | head -n 1 || true)"
    if [ -z "$bak" ]; then
      warn "No backup found for $(display_for "$id") at $dest"
      continue
    fi
    cur_v="$(manifest_version "$dest")"; [ -n "$cur_v" ] || cur_v="unknown"
    bak_v="$(manifest_version "$bak")"; [ -n "$bak_v" ] || bak_v="unknown"
    log "Rollback $(display_for "$id"): $dest"
    log "  Current: v$cur_v -> Backup: $bak (v$bak_v)"
    if [ "$ASSUME_YES" -ne 1 ]; then
      read -r -p "Restore this backup? [y/N] " ans
      case "$ans" in y|Y|yes|YES) ;; *) log "Skipped."; continue ;; esac
    fi
    if [ -e "$dest" ]; then
      if ! is_quorum_dir "$dest"; then
        warn "Refusing to replace unrecognized directory (not a Quorum install): $dest"
        continue
      fi
      tmp="${dest}.quorum-rollback-tmp.$$"
      mv "$dest" "$tmp" || { warn "Could not move current install; skipping."; continue; }
      if mv "$bak" "$dest"; then
        rm -rf "$tmp"
        rmdir "$(dirname "$bak")" 2>/dev/null || true
        log "  Restored v$bak_v from backup."
      else
        mv "$tmp" "$dest" 2>/dev/null || true
        warn "Could not restore backup; current install left in place."
      fi
    else
      if mv "$bak" "$dest"; then
        rmdir "$(dirname "$bak")" 2>/dev/null || true
        log "  Restored v$bak_v from backup."
      else
        warn "Could not restore backup: $bak"
      fi
    fi
  done
  exit 0
fi

hr
log "QUORUM — UNIVERSAL INSTALLER v$VERSION"
hr

# ---- companion detection (global and project-local) ------------------------
CF_DIRS=(
  "$HOME/.agents/skills/security-audit"
  "$HOME/.config/opencode/skills/security-audit"
  "$HOME/.claude/skills/security-audit"
  "$HOME/.codex/skills/security-audit"
  "$HOME/.gemini/skills/security-audit"
  "$HOME/.opencode/skills/security-audit"
  "$PROJECT/.agents/skills/security-audit"
  "$PROJECT/.claude/skills/security-audit"
  "$PROJECT/.codex/skills/security-audit"
  "$PROJECT/.opencode/skills/security-audit"
)
detect_cloudflare() {
  local d
  for d in "${CF_DIRS[@]}"; do [ -f "$d/SKILL.md" ] && { printf '%s' "$d"; return 0; }; done
  return 1
}
detect_plannotator() {
  local exe="" d name
  for name in plannotator plannotator.exe plannotator.cmd plannotator.bat; do
    exe="$(type -P "$name" 2>/dev/null || true)"
    [ -n "$exe" ] && { printf '%s' "$exe"; return 0; }
  done
  for d in "$HOME/.plannotator" "$PROJECT/.plannotator" "$HOME/.config/plannotator" "$PROJECT/.config/plannotator"; do
    [ -e "$d" ] && { printf '%s' "$d"; return 0; }
  done
  return 1
}
detect_context7() {
  # Best effort: look for a Context7 entry in common MCP/agent config files.
  local f
  for f in \
    "$HOME/.config/opencode/opencode.json" "$HOME/.config/opencode/opencode.jsonc" \
    "$HOME/.codex/config.toml" "$HOME/.cursor/mcp.json" "$HOME/.claude.json" \
    "$HOME/.mcp.json" \
    "$PROJECT/.mcp.json" "$PROJECT/.cursor/mcp.json" "$PROJECT/.vscode/mcp.json" \
    "$PROJECT/opencode.json" "$PROJECT/opencode.jsonc" \
    "$PROJECT/.opencode/opencode.json" "$PROJECT/.opencode/opencode.jsonc" \
    "$PROJECT/.codex/config.toml"; do
    [ -f "$f" ] || continue
    if grep -qi 'context7' "$f" 2>/dev/null; then printf '%s' "$f"; return 0; fi
  done
  return 1
}
detect_codegraph() {
  local d
  if has_cmd codegraph; then printf '%s' "$(type -P codegraph 2>/dev/null || true)"; return 0; fi
  for d in "$PROJECT/.codegraph" "$HOME/.codegraph"; do
    [ -d "$d" ] && { printf '%s' "$d"; return 0; }
  done
  return 1
}
c7_guidance() {
  log "Context7: https://github.com/upstash/context7  docs: https://context7.com/docs"
  log "MCP endpoint: https://mcp.context7.com/mcp (or official ctx7 setup; API key optional/recommended)."
  log "Configure with its official integration; Quorum never edits MCP config or installs it silently."
}
cg_guidance() {
  log "CodeGraph: https://github.com/colbymchenry/codegraph  docs: https://colbymchenry.github.io/codegraph/"
  log "Official CLI: @colbymchenry/codegraph; wire agents with its installer, then codegraph init per project."
  log "Builds a local .codegraph/ index; Quorum never installs, configures, or indexes silently."
}
pl_guidance() {
  log "Plannotator: https://plannotator.ai/  docs: https://docs.plannotator.ai/"
  log "Install using its official documented integration for your agent."
  log "Quorum does not download or execute it automatically."
}
cf_guidance() {
  log "Cloudflare Security Audit: https://github.com/cloudflare/security-audit-skill"
  log "Official skill dir: .../tree/main/skills/security-audit (skill id: security-audit)"
  log "Verify source, preserve MIT license/notices, record upstream commit."
  log "Do not replace an existing user-owned security-audit without permission."
}

# ---- companion selection parsing -------------------------------------------
companion_list() {
  local raw item out="" seen=""
  raw="$(printf '%s' "${COMPANIONS:-}" | tr '[:upper:]' '[:lower:]' | tr -d '[:space:]')"
  case "$raw" in
    ""|none) return 0 ;;
    existing) printf 'existing'; return 0 ;;
    both) printf 'plannotator cloudflare'; return 0 ;;
    all) printf 'plannotator cloudflare context7 codegraph'; return 0 ;;
  esac
  for item in $(printf '%s' "$raw" | tr ',' ' '); do
    case "$item" in
      plannotator|cloudflare|context7|codegraph) ;;
      *) warn "Unknown companion: $item"; continue ;;
    esac
    case " $seen " in *" $item "*) continue ;; esac
    seen="$seen $item"; out="$out $item"
  done
  printf '%s' "${out# }"
}
has_companion() { case " $COMPANION_LIST " in *" $1 "*) return 0 ;; esac; return 1; }

# ---- selections ------------------------------------------------------------
if [ "$ALL" -eq 1 ]; then
  TARGETS="$(detect_agents)"
elif [ -n "$AGENT" ]; then
  valid_agent "$AGENT" || die "Unsupported agent: $AGENT"
  TARGETS=" $AGENT"
elif [ "$ASSUME_YES" -eq 1 ]; then
  TARGETS="$(detect_agents)"
  [ -z "$TARGETS" ] && die "No agents detected; use --agent NAME"
else
  echo "STEP 1 — SELECT CODING AGENT"
  echo " [1] Detect installed agents   [2] Select manually   [3] All detected"
  read -r -p "Choice: " c
  case "$c" in
    1|3) TARGETS="$(detect_agents)" ;;
    2)
      echo "Supported: $(for row in "${AGENTS[@]}"; do printf '%s ' "${row%%|*}"; done)"
      read -r -p "Agent id(s), space separated: " TARGETS ;;
    *) die "Invalid choice" ;;
  esac
  echo "STEP 2 — INSTALLATION SCOPE"
  read -r -p "[1] Project-Local  [2] Global: " c
  [ "$c" = "2" ] && SCOPE="global" || SCOPE="local"
  echo "STEP 3 — COMPANIONS"
  echo " [1] Plannotator  [2] Cloudflare Security Audit  [3] Context7  [4] CodeGraph"
  echo " [5] All four  [6] Skip  [7] Already installed (detect and reuse, global or local)"
  read -r -p "Choice: " c
  case "$c" in
    1) COMPANIONS="plannotator" ;; 2) COMPANIONS="cloudflare" ;;
    3) COMPANIONS="context7" ;; 4) COMPANIONS="codegraph" ;;
    5) COMPANIONS="all" ;; 7) COMPANIONS="existing" ;; *) COMPANIONS="none" ;;
  esac
fi

[ -z "$SCOPE" ] && SCOPE="local"
[ -z "$TARGETS" ] && die "No agents selected"
[ -z "$COMPANIONS" ] && COMPANIONS="none"
COMPANION_LIST="$(companion_list)"

# ---- review ----------------------------------------------------------------
hr
log "STEP 5 — INSTALLATION REVIEW"
log "Source:      $SRC"
log "Scope:       $SCOPE"
log "Companions:  ${COMPANION_LIST:-none}"
log "Auto-invoke: strongest documented mechanism (see adapters/)"
log "Targets:"
for id in $TARGETS; do
  valid_agent "$id" || { warn "Skipping unsupported agent: $id"; continue; }
  log "  - $(display_for "$id") -> $(dest_for "$id")"
  is_catalog_agent "$id" || log "      (generic fallback — verify against this agent's docs)"
done
hr
if [ "$ASSUME_YES" -ne 1 ]; then
  read -r -p "Confirm installation? [y/N] " ans
  case "$ans" in y|Y|yes|YES) ;; *) log "Cancelled."; exit 0 ;; esac
fi

# ---- install core -----------------------------------------------------------
install_one() {
  local id="$1" dest; dest="$(dest_for "$id")"
  log "Installing Quorum for $(display_for "$id") -> $dest"
  is_catalog_agent "$id" || warn "Generic fallback path — verify against the agent's docs."
  if [ -e "$dest" ]; then
    if ! is_quorum_dir "$dest"; then
      warn "Refusing to replace unrecognized directory (not a Quorum install): $dest"
      return 0
    fi
    local old_v bak bak_root
    old_v="$(manifest_version "$dest")"
    bak_root="$(backup_root)/$(dest_key "$id" "$dest")"
    mkdir -p "$bak_root"
    bak="$bak_root/$(date -u +%Y%m%d%H%M%S)"
    if [ -e "$bak" ]; then bak="${bak}.$$"; fi
    mv "$dest" "$bak" && log "  Backup: $bak"
    if [ "$UPDATE" -eq 1 ]; then
      if [ -n "$old_v" ]; then log "  Updating from v$old_v to v$VERSION"
      else log "  Updating (previous version unknown) to v$VERSION"; fi
    else
      warn "Existing installation backed up; use --update for explicit updates."
    fi
  fi
  mkdir -p "$dest"
  # Copy canonical skill + methodology + assets. No symlinks into a dev clone.
  cp "$SRC/SKILL.md" "$dest/SKILL.md"
  cp -R "$SRC/references" "$SRC/adapters" "$SRC/integrations" "$SRC/assets" "$dest/"
  # Carry the license file with every installed copy.
  [ -f "$SRC/LICENSE" ] && cp "$SRC/LICENSE" "$dest/LICENSE"
  if [ "$id" = "codex" ]; then
    codex_base="$(dirname "$(dirname "$dest")")"
    adir="$codex_base/agents"
    yaml="$adir/openai.yaml"
    marker="$adir/.quorum-managed-openai-yaml"
    if [ -e "$yaml" ]; then
      warn "Existing agents/openai.yaml preserved; implicit invocation needs manual config."
    else
      mkdir -p "$adir"
      cp "$SRC/config/agents/openai.yaml" "$yaml"
      printf 'quorum\n' > "$marker"
      log "  Implicit invocation enabled via agents/openai.yaml"
    fi
  fi
  write_manifest "$id" "$dest"
  prune_backups "$id" "$dest" 3
  log "  Done."
}
for id in $TARGETS; do valid_agent "$id" && install_one "$id"; done

# ---- owned skills manager runtime -------------------------------------------
install_skills_runtime() {
  if ! command -v node >/dev/null 2>&1; then
    warn "Node.js not found; skills manager runtime not copied to ~/.quorum (manager CLI requires Node.js 22+)."
    return 0
  fi
  if node "$SRC/bin/quorum-skills.js" runtime install --source "$SRC" --yes >/dev/null 2>&1; then
    log "Skills manager runtime installed under ${QUORUM_HOME:-$HOME/.quorum}/bin and ${QUORUM_HOME:-$HOME/.quorum}/lib"
  else
    warn "Skills manager runtime was not updated; run: node \"$SRC/bin/quorum-skills.js\" runtime install --source \"$SRC\" --yes"
  fi
}
install_skills_runtime

# ---- companions (official, user-controlled, no silent downloads) ------------
if [ "$COMPANION_LIST" = "existing" ]; then
  hr
  log "COMPANIONS — detecting existing installations (global and local)"
  cf="$(detect_cloudflare || true)"; pl="$(detect_plannotator || true)"
  c7="$(detect_context7 || true)"; cg="$(detect_codegraph || true)"
  if [ -n "$cf" ]; then log "Cloudflare Security Audit: found at $cf — reusing"
  else log "Cloudflare Security Audit: not detected"; cf_guidance; fi
  if [ -n "$pl" ]; then log "Plannotator: found at $pl — reusing"
  else log "Plannotator: not detected"; pl_guidance; fi
  if [ -n "$c7" ]; then log "Context7: configured in $c7 — reusing"
  else log "Context7: not detected"; c7_guidance; fi
  if [ -n "$cg" ]; then log "CodeGraph: found at $cg — reusing"
  else log "CodeGraph: not detected"; cg_guidance; fi
  hr
elif [ -n "$COMPANION_LIST" ]; then
  hr
  log "COMPANIONS — official installation guidance"
  if has_companion plannotator; then pl_guidance; fi
  if has_companion cloudflare; then cf_guidance; fi
  if has_companion context7; then c7_guidance; fi
  if has_companion codegraph; then cg_guidance; fi
  hr
fi

log "Installation complete. Verify discovery with tests/prompts.json and record"
log "results in docs/compatibility-matrix.md."
exit 0
