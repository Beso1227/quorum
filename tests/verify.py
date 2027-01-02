#!/usr/bin/env python3
"""Quorum static verification.

Validates structure, frontmatter, cross-references, metadata, adapters,
companion provenance, test-authenticity wiring, installer flags, and docs.
No external network calls. Exit 0 when all checks pass, 1 otherwise.
"""
from __future__ import annotations
import base64
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PASS: list[str] = []
FAIL: list[str] = []

def ok(name: str, cond: bool, detail: str = "") -> None:
    (PASS if cond else FAIL).append(name + ((" — " + detail) if detail and not cond else ""))

def read(rel: str) -> str:
    p = ROOT / rel
    if not p.is_file():
        ok(f"exists: {rel}", False, "missing file")
        return ""
    return p.read_text(encoding="utf-8", errors="replace")

# 1. Required files
required = [
    "SKILL.md", "README.md", "LICENSE", "VERSION", "CHANGELOG.md",
    "package.json", "bin/quorum.js",
    "references/automatic-invocation.md", "references/audit-selection.md",
    "references/project-discovery.md", "references/whole-product-inspection.md",
    "references/engineering-assessments.md", "references/ui-ux.md",
    "references/seo-aeo-geo.md", "references/software-maintenance.md",
    "references/security.md", "references/specialist-roles.md",
    "references/subagent-orchestration.md", "references/evidence-verification.md",
    "references/test-authenticity.md",
    "references/planning.md", "references/implementation.md",
    "references/persistent-memory.md", "references/traceability.md",
    "references/post-implementation-verification.md",
    "adapters/opencode.md", "adapters/codex.md", "adapters/claude-code.md",
    "adapters/cursor.md", "adapters/windsurf.md", "adapters/gemini-cli.md",
    "adapters/github-copilot.md", "adapters/cline.md", "adapters/roo-code.md",
    "integrations/cloudflare-security-audit.md", "integrations/plannotator.md",
    "integrations/context7.md", "integrations/codegraph.md",
    "assets/audit-selector.md", "assets/scope-ledger-template.md",
    "assets/finding-template.md", "assets/report-template.md", "assets/plan-template.md",
    "install/install.sh", "install/install.ps1", "install/uninstall.sh", "install/uninstall.ps1",
    "config/agents/openai.yaml",
    "tests/prompts.json", "tests/README.md", "tests/verify.py",
    "docs/compatibility-matrix.md", "docs/installation.md", "docs/architecture.md",
    "docs/agent-support.md", "docs/skill-manager.md",
    "references/skill-manager.md", "bin/quorum-skills.js",
    "tests/skills.test.js",
    "tests/skill-bench.js",
]
skill_files = [
    "lib/skills/util.js", "lib/skills/hosts.js", "lib/skills/frontmatter.js",
    "lib/skills/vault.js", "lib/skills/sources.js", "lib/skills/backup.js",
    "lib/skills/catalog.js", "lib/skills/search.js", "lib/skills/audit.js",
    "lib/skills/doctor.js", "lib/skills/report.js", "lib/skills/opencode.js",
    "lib/skills/runtime.js", "lib/skills/discover.js", "lib/skills/cli.js",
    "lib/skills/routing.js", "lib/skills/descriptions.js", "lib/skills/skillspector.js", "lib/skills/cli-bundle.js", "lib/skills/registry.js", "lib/skills/check.js",
    "host/shared/manager-skill/SKILL.md", "host/shared/quorum-update/SKILL.md", "host/shared/rules.md",
]
required.extend(skill_files)
for rel in required:
    ok(f"exists: {rel}", (ROOT / rel).is_file())

# 2. SKILL.md frontmatter
skill = read("SKILL.md")
ok("SKILL.md has frontmatter", skill.startswith("---\n"))
ok("SKILL.md name is quorum", bool(re.search(r'^name:\s*quorum\s*$', skill, re.M)))
ok("SKILL.md has description", bool(re.search(r'^description:', skill, re.M)))
ok("SKILL.md not user-invoked (no disable-model-invocation)", "disable-model-invocation" not in skill)
ok("SKILL.md does not disable opencode autoinvoke", "opencode/autoinvoke: false" not in skill)
for kw in ["Full Project Audit", "six", "Stage 1", "Stage 2", "Stage 3", "re-audit", "Cloudflare", "Plannotator", "Context7", "CodeGraph", "test-authenticity.md", "performative"]:
    ok(f"SKILL.md covers '{kw}'", kw.lower() in skill.lower())

# 3. Codex config
codex = read("config/agents/openai.yaml")
ok("openai.yaml name", bool(re.search(r'^name:\s*quorum', codex, re.M)))
ok("openai.yaml allow_implicit_invocation true", "allow_implicit_invocation: true" in codex)
ok("openai.yaml has description", "description:" in codex)

# 4. Cross-references: every `references/...` / `assets/...` / `integrations/...` path named in SKILL.md exists
for rel in sorted(set(re.findall(r'(?:references|assets|integrations|adapters|docs|config|tests)/[A-Za-z0-9_.\-/]+\.(?:md|yaml|json|py|sh|ps1)', skill))):
    ok(f"SKILL.md ref resolves: {rel}", (ROOT / rel).is_file())

# 5. Invocation tests JSON
try:
    data = json.loads(read("tests/prompts.json"))
    ok("prompts.json valid JSON", isinstance(data, dict))
    for key in ("positive", "negative", "scope_gate"):
        ok(f"prompts.json has {key}", key in data and len(data[key]) > 0)
    ids = [i["id"] for k in ("positive", "negative", "scope_gate") for i in data[k]]
    ok("prompt ids unique", len(ids) == len(set(ids)))
except Exception as exc:  # noqa: BLE001
    ok("prompts.json valid JSON", False, str(exc))

# 5b. npm package
try:
    pkg = json.loads(read("package.json"))
    ok("package.json valid JSON", isinstance(pkg, dict))
    ok("package name is scoped", pkg.get("name") == "@bhany_24/quorum")
    ok("package bin entry", "quorum" in pkg.get("bin", {}))
    ok("package files whitelist", isinstance(pkg.get("files"), list) and "install/" in pkg["files"])
    for entry in ["bin/", "lib/", "host/", "install/", "docs/", "references/"]:
        ok(f"package files whitelist includes {entry}",
           isinstance(pkg.get("files"), list) and entry in pkg["files"])
    for excl in ["!**/.env", "!**/.env.*", "!**/__pycache__/", "!**/*.py[cod]",
                 "!**/*.log", "!**/*.tgz", "!**/tmp/", "!**/.DS_Store"]:
        ok(f"package files whitelist excludes {excl}",
           isinstance(pkg.get("files"), list) and excl in pkg["files"])
    ok("package zero runtime deps", not pkg.get("dependencies"))
    engine_text = pkg.get("engines", {}).get("node", "")
    ok("package node engine requires supported Node.js",
       engine_text.startswith(">=") and engine_text[2:].isdigit() and int(engine_text[2:]) >= 22,
       engine_text)
    lock = json.loads(read("package-lock.json"))
    ok("package-lock matches package name and engine",
       lock.get("name") == pkg.get("name")
       and lock.get("packages", {}).get("", {}).get("engines", {}).get("node") == engine_text)
    web_pkg = json.loads(read("website/package.json"))
    ok("website node engine matches root", web_pkg.get("engines", {}).get("node") == engine_text)
    web_lock = json.loads(read("website/package-lock.json"))
    ok("website package-lock root engine matches root",
       web_lock.get("packages", {}).get("", {}).get("engines", {}).get("node") == engine_text)
    root_version = read("VERSION").strip()
    ok("VERSION matches package.json version", root_version == pkg.get("version"), root_version)
    ok("website layout softwareVersion matches VERSION",
       f'softwareVersion: "{root_version}"' in read("website/app/layout.tsx"))
    ok("website llms.txt version matches VERSION",
       f"- Version: {root_version}" in read("website/public/llms.txt"))
    refs_count = len(list((ROOT / "references").glob("*.md")))
    ok("README references count matches filesystem",
       f"# {refs_count} modular methodology files" in read("README.md"), str(refs_count))
    ok("architecture references count matches filesystem",
       f"# {refs_count} modular methodology files" in read("docs/architecture.md"), str(refs_count))
except Exception as exc:  # noqa: BLE001
    ok("package.json valid JSON", False, str(exc))
binjs = read("bin/quorum.js")
ok("bin has node shebang", binjs.startswith("#!/usr/bin/env node"))
ok("bin wraps both installers", "install.ps1" in binjs and "install.sh" in binjs)
ok("bin maps CLI flags", "--companions" in binjs and "-Companions" in binjs)
for tok in ["Windows", "macOS", "Linux", "powershell.exe", "pwsh", "bash"]:
    ok(f"bin documents cross-platform shell '{tok}'", tok in binjs)

# 6. Compatibility matrix honest statuses
matrix = read("docs/compatibility-matrix.md")
ok("matrix has verified status column", "| Verification" in matrix or "Verification" in matrix)
ok("matrix mentions unverified", "unverified" in matrix.lower())

# 7. Companion provenance
cf = read("integrations/cloudflare-security-audit.md")
for token in ["github.com/cloudflare/security-audit-skill", "security-audit", "MIT", "sandbox", "Do not"]:
    ok(f"Cloudflare adapter mentions '{token}'", token.lower() in cf.lower())
pl = read("integrations/plannotator.md")
for token in ["plannotator.ai", "docs.plannotator.ai", "Markdown", "Do not silently install"]:
    ok(f"Plannotator adapter mentions '{token}'", token.lower() in pl.lower())
c7 = read("integrations/context7.md")
for token in ["github.com/upstash/context7", "context7.com/docs", "mcp.context7.com",
              "MIT", "never downloads", "secrets", "Never claim"]:
    ok(f"Context7 adapter mentions '{token}'", token.lower() in c7.lower())
cg = read("integrations/codegraph.md")
for token in ["github.com/colbymchenry/codegraph", ".codegraph/", "codegraph init",
              "MIT", "silently", "Never claim", "Do not install"]:
    ok(f"CodeGraph adapter mentions '{token}'", token.lower() in cg.lower())

# 7b. Test authenticity methodology wiring
ta = read("references/test-authenticity.md")
for token in ["real test", "performative", "generic", "assertion", "mutation",
              "revert", "red", "green", "skipped", "self-fulfilling",
              "continue-on-error", "exit-zero", "Do not"]:
    ok(f"test-authenticity.md covers '{token}'", token.lower() in ta.lower())
ok("SKILL.md links test authenticity reference",
   "references/test-authenticity.md" in skill)
for doc_rel, token in [
    ("references/engineering-assessments.md", "Test authenticity gate"),
    ("references/whole-product-inspection.md", "test-authenticity.md"),
    ("references/project-discovery.md", "test-authenticity.md"),
    ("references/specialist-roles.md", "test authenticity"),
    ("references/evidence-verification.md", "test-authenticity.md"),
    ("references/software-maintenance.md", "test-authenticity.md"),
    ("references/planning.md", "test-authenticity.md"),
    ("references/implementation.md", "test-authenticity.md"),
    ("references/post-implementation-verification.md", "test-authenticity.md"),
    ("assets/report-template.md", "Test authenticity verdict"),
    ("assets/plan-template.md", "test-authenticity.md"),
]:
    ok(f"{doc_rel} enforces test authenticity ({token})", token.lower() in read(doc_rel).lower())

# 8. Installer flags present
inst_sh = read("install/install.sh")
inst_ps = read("install/install.ps1")
for flag in ["--local", "--global", "--agent", "--dest", "--all", "--project", "--companions", "--help", "--update", "--uninstall",
             "--status", "--check-update", "--rollback", "--offline"]:
    ok(f"install.sh supports {flag}", flag in inst_sh)
for flag in ["-Local", "-Global", "-Agent", "-Dest", "-All", "-Project", "-Companions", "-Help", "-Update", "-Uninstall",
             "-Status", "-CheckUpdate", "-Rollback", "-Offline"]:
    ok(f"install.ps1 supports {flag}", flag in inst_ps)
ok("install.sh has review step", "REVIEW" in inst_sh)
ok("install.sh detects existing companions",
   "detect_cloudflare" in inst_sh and "detect_plannotator" in inst_sh
   and "detect_context7" in inst_sh and "detect_codegraph" in inst_sh
   and "existing" in inst_sh)
ok("install.ps1 detects existing companions",
   "Detect-Cloudflare" in inst_ps and "Detect-Plannotator" in inst_ps
   and "Detect-Context7" in inst_ps and "Detect-CodeGraph" in inst_ps
   and "existing" in inst_ps)
for cid in ["plannotator", "cloudflare", "context7", "codegraph", "existing", "none"]:
    ok(f"install.sh supports companion '{cid}'", cid in inst_sh)
    ok(f"install.ps1 supports companion '{cid}'", cid in inst_ps)
ok("install.sh parses comma-separated companion lists",
   "companion_list" in inst_sh and "tr ',' ' '" in inst_sh)
ok("install.ps1 parses comma-separated companion lists",
   "Normalize-Companions" in inst_ps and "-split ','" in inst_ps)
ok("install.sh supports all four shortcut",
   "all) printf 'plannotator cloudflare context7 codegraph'" in inst_sh)
ok("install.ps1 supports all four shortcut",
   "if($r -eq 'all'){ return @('plannotator','cloudflare','context7','codegraph') }" in inst_ps)
ok("CLI documents existing companion option", "existing" in binjs)
ok("CLI documents context7 and codegraph companions",
   "context7" in binjs.lower() and "codegraph" in binjs.lower() and "--companions all" in binjs)
ok("README documents existing companion option", "existing" in read("README.md"))
for tok in ["Context7", "CodeGraph", "context7.md", "codegraph.md"]:
    ok(f"README companions mention '{tok}'", tok.lower() in read("README.md").lower())
inst_doc_early = read("docs/installation.md")
for tok in ["Context7", "CodeGraph", "context7.md", "codegraph.md", "context7,codegraph", "all"]:
    ok(f"installation.md companions mention '{tok}'", tok.lower() in inst_doc_early.lower())
arch = read("docs/architecture.md")
for tok in ["context7.md", "codegraph.md", "test-authenticity.md",
            "four independent companions", "Real-test proof"]:
    ok(f"architecture.md covers '{tok}'", tok.lower() in arch.lower())
for tok in ["Context7", "CodeGraph"]:
    ok(f"compatibility-matrix covers companion '{tok}'", tok.lower() in matrix.lower())
uninst_sh = read("install/uninstall.sh")
uninst_ps = read("install/uninstall.ps1")
ok("uninstallers refuse unknown dirs", "Refusing to remove unrecognized" in uninst_sh or "Refusing" in uninst_ps)
for tok in ["Context7", "CodeGraph"]:
    ok(f"uninstall.sh notes companion '{tok}' is managed separately", tok in uninst_sh)
    ok(f"uninstall.ps1 notes companion '{tok}' is managed separately", tok in uninst_ps)
    ok(f"software-maintenance tracks companion '{tok}'", tok in read("references/software-maintenance.md"))
ok("install.sh has HOME/USERPROFILE fallback", "USERPROFILE" in inst_sh and "HOME" in inst_sh)
ok("uninstall.sh has HOME/USERPROFILE fallback", "USERPROFILE" in uninst_sh and "HOME" in uninst_sh)
ok("install.ps1 resolves home from USERPROFILE/HOME",
   "$env:USERPROFILE" in inst_ps and "$env:HOME" in inst_ps and "$HomeDir" in inst_ps)
ok("uninstall.ps1 resolves home from USERPROFILE/HOME",
   "$env:USERPROFILE" in uninst_ps and "$env:HOME" in uninst_ps and "$HomeDir" in uninst_ps)
ok("PowerShell scripts use OS path-joining helper",
   "function P {" in inst_ps and "function P {" in uninst_ps)
ok("PowerShell scripts avoid literal backslash skill paths",
   "\\skills\\quorum" not in inst_ps and "\\skills\\quorum" not in uninst_ps)
ok("bash scripts detect Windows command shims", "has_cmd" in inst_sh and "Windows_NT" in inst_sh)
ok("bash agent detection ignores shell builtins", "type -P" in inst_sh)
ok("PowerShell agent detection uses applications only",
   "Get-Command $a.cmd -CommandType Application" in inst_ps)
ok("bash backup keys have cross-platform hash fallbacks",
   all(x in inst_sh for x in ["sha256sum", "shasum", "openssl"]))
ok("bash scripts are re-exec safe under sh", "BASH_VERSION" in inst_sh and "BASH_VERSION" in uninst_sh)

# 8b. Update system
ver = read("VERSION").strip()
pkg_ver = json.loads(read("package.json")).get("version")
ok("VERSION matches package.json version", bool(ver) and ver == pkg_ver, f"{ver} != {pkg_ver}")
ok("CHANGELOG has heading for VERSION", f"## {ver}" in read("CHANGELOG.md"))
ok("README reports VERSION", f"v{ver}" in read("README.md"))
ok("installation manifest example matches VERSION",
   f'"version": "{ver}"' in read("docs/installation.md"))
ok("website structured data reports VERSION",
   f'softwareVersion: "{ver}"' in read("website/app/layout.tsx"))
ok("website footer reports VERSION", f"v{ver}" in read("website/components/Footer.tsx"))
ok("llms.txt reports VERSION", f"Version: {ver}" in read("website/public/llms.txt"))
ok("release badge reports VERSION", f"V{ver}" in read(".github/badges/release.svg"))
ok("install.sh reads VERSION file", '"$SRC/VERSION"' in inst_sh)
ok("install.ps1 reads VERSION file", "'VERSION'" in inst_ps)
ok("install.sh writes manifest", ".quorum-manifest.json" in inst_sh and "write_manifest" in inst_sh)
ok("install.ps1 writes manifest", ".quorum-manifest.json" in inst_ps and "Write-Manifest" in inst_ps)
ok("install.sh prunes backups", "prune_backups" in inst_sh)
ok("install.ps1 prunes backups", "Remove-OldBackups" in inst_ps)
ok("backups stored outside skill dirs", ".quorum" in inst_sh and ".quorum" in inst_ps)
ok("no sibling .quorum-bak backups", ".quorum-bak." not in inst_sh and ".quorum-bak." not in inst_ps)
ok("install.sh status/check-update implemented", "manifest_version" in inst_sh and "latest_version" in inst_sh)
ok("install.ps1 status/check-update implemented", "Get-ManifestVersion" in inst_ps and "Get-LatestVersion" in inst_ps)
ok("install.sh rollback implemented", "ROLLBACK" in inst_sh and "quorum-rollback-tmp" in inst_sh)
ok("install.ps1 rollback implemented", "$Rollback" in inst_ps and "quorum-rollback-tmp" in inst_ps)
ok("install.sh refuses non-Quorum dirs on update", "Refusing to replace unrecognized" in inst_sh)
ok("install.ps1 refuses non-Quorum dirs on update", "Refusing to replace unrecognized" in inst_ps)
ok("installers agree on windsurf global path",
   "$HOME/.windsurf/rules" in inst_sh and "(P $HomeDir '.windsurf' 'rules')" in inst_ps)
ok("bin maps update flags", all(x in binjs for x in ["-Status", "-CheckUpdate", "-Rollback", "-Offline"]))
ok("bin has no pnpm example", "pnpm" not in binjs.lower())
readme = read("README.md")
for tok in ["--status", "--check-update", "--rollback", ".quorum-manifest.json", "Updating"]:
    ok(f"README documents {tok}", tok in readme)
inst_doc = read("docs/installation.md")
for tok in ["--status", "--check-update", "--rollback", "--offline", ".quorum-manifest.json", "Release flow"]:
    ok(f"installation.md documents {tok}", tok in inst_doc)
ok("CHANGELOG documents update system", "--check-update" in read("CHANGELOG.md") and "--rollback" in read("CHANGELOG.md"))
readme_text = read("README.md")
ok("README contains compact workflow diagram",
   "```mermaid" in readme_text and "flowchart LR" in readme_text and "Stage 3" in readme_text)
ok("workflow diagram covers selector and gates",
   all(t in readme_text for t in ["Compact scope selector", "Scope Ledger", "Re-audit", "Stage 1", "Stage 2"]))

# 9. No divergent methodology: adapters point to canonical SKILL.md
adapters = sorted((ROOT / "adapters").glob("*.md"))
ok("broad adapter coverage (>=30)", len(adapters) >= 30, f"found {len(adapters)}")
support_doc = read("docs/agent-support.md")
for aid in ["aider", "kiro", "generic", "opencode", "codebuff"]:
    ok(f"agent-support.md covers {aid}", aid in support_doc)
for a in adapters:
    txt = a.read_text(encoding="utf-8", errors="replace")
    ok(f"adapter points to canonical: {a.name}", "SKILL.md" in txt)
adapter_ids = sorted(a.stem for a in adapters if a.stem != "generic")
ok("33 named adapters plus generic fallback", len(adapter_ids) == 33 and (ROOT / "adapters" / "generic.md").is_file(),
   f"named={len(adapter_ids)}")
ok("agent-support.md lists every named adapter", all(f"`{aid}`" in support_doc for aid in adapter_ids))
ok("install.sh catalog lists every named adapter", all(f'"{aid}|' in inst_sh for aid in adapter_ids))
ok("install.ps1 catalog lists every named adapter", all(f"id='{aid}'" in inst_ps for aid in adapter_ids))
ok("uninstall.ps1 resolves generic fallback agents",
   ".agents" in uninst_ps and ".config" in uninst_ps and "quorum" in uninst_ps)
ok("uninstall.sh resolves generic fallback agents",
   ".agents" in uninst_sh and ".config" in uninst_sh and "quorum" in uninst_sh)
ok("bin maps --dest for all shells", "'--dest': '-Dest'" in binjs and "'--dest'" in binjs)
ok("install.sh accepts any simple CLI agent id",
   "a-z0-9._-" in inst_sh and "is_catalog_agent" in inst_sh)
ok("install.ps1 accepts any simple CLI agent id",
   "a-z0-9._-" in inst_ps and "IsCatalogAgent" in inst_ps)
ok("uninstall.sh supports --dest and custom agent ids",
   "--dest" in uninst_sh and "a-z0-9._-" in uninst_sh)
ok("uninstall.ps1 supports -Dest and custom agent ids",
   "$Dest" in uninst_ps and "a-z0-9._-" in uninst_ps)
ok("install.sh --dest yields a single target",
   'if [ -n "$DEST" ]; then' in inst_sh and "overrides every computed destination" in inst_sh)
ok("install.ps1 -Dest yields a single target",
   "if($Dest){" in inst_ps and "overrides every computed destination" in inst_ps)
ok("installers guard replacements with frontmatter check",
   "is_quorum_dir" in inst_sh and "IsQuorumDir" in inst_ps
   and "is_quorum_dir" in uninst_sh and "IsQuorumDir" in uninst_ps)
ok("installers resolve latest version from GitHub VERSION",
   "github_latest_version" in inst_sh and "Get-GitHubLatestVersion" in inst_ps
   and "https://raw.githubusercontent.com/Beso1227/quorum/main/VERSION" in inst_sh
   and "https://raw.githubusercontent.com/Beso1227/quorum/main/VERSION" in inst_ps)
ok("npm latest fallback verifies package ownership",
   "repository.url" in inst_sh and "Beso1227/quorum" in inst_sh
   and "repository.url" in inst_ps and "Beso1227/quorum" in inst_ps)
ok("update hint uses the working GitHub install command",
   "npx --yes --allow-git=all github:Beso1227/quorum --update --yes" in inst_sh
   and "npx --yes --allow-git=all github:Beso1227/quorum --update --yes" in inst_ps)
for doc_name, doc_text in [("README.md", read("README.md")),
                           ("installation.md", read("docs/installation.md")),
                           ("generic adapter", read("adapters/generic.md")),
                           ("agent-support.md", read("docs/agent-support.md"))]:
    ok(f"{doc_name} documents --dest for any CLI agent", "--dest" in doc_text)

# 10. Scope selector options
sel = read("assets/audit-selector.md")
ok("selector has full audit option", "FULL PROJECT AUDIT" in sel)
ok("selector has specific areas option", "SELECT SPECIFIC AUDIT AREAS" in sel)
for cat in ["Product & Business", "UI & UX", "Engineering", "Platforms", "Infrastructure", "SEO & Growth", "Maintenance & Updates", "Other"]:
    ok(f"selector has category {cat}", cat in sel)
ok("selector supports multi-select", "multiple: true" in sel and "multi-select" in sel.lower())
ok("selector is compact (no full subarea dump)", "[ ] Technical SEO" not in sel and "[ ] Outdated dependencies" not in sel)
ok("selector has compact text fallback", "Compact text fallback" in sel)
ok("selector has required fine-tune step", "Fine-tune" in sel and "REQUIRED" in sel and "never skip" in sel.lower())
ok("selector/audit-selection/SKILL never make fine-tune optional-only",
   all("only when the user asks" not in t.lower() and "only if requested" not in t.lower()
       for t in [sel, read("references/audit-selection.md"), read("SKILL.md")]))
sel_ref = read("references/audit-selection.md")
ok("audit-selection forbids giant checklist", "never dump" in sel_ref.lower())
ok("audit-selection covers fine-tune", "fine-tune" in sel_ref.lower())
ok("selector exposes repository hygiene under Engineering",
   "repository hygiene" in sel.lower())
ok("audit-selection exposes repository hygiene and settings",
   all(tok in " ".join(sel_ref.lower().split()) for tok in [
       "repository hygiene", "repository settings", "branch protection",
       "secret scanning", "dependency automation", "action pinning"]))
opencode_adapter = read("adapters/opencode.md")
ok("OpenCode adapter covers multi-select question UI",
   "multiple: true" in opencode_adapter and "question" in opencode_adapter.lower())
opencode_companions = opencode_adapter.lower()
for tok in ["context7", "codegraph", ".codegraph/", "managed"]:
    ok(f"OpenCode adapter covers companion '{tok}'", tok in opencode_companions)

# 11. Repository hygiene and community files
for f in [".gitattributes", ".editorconfig", ".github/workflows/ci.yml",
          ".github/workflows/publish.yml",
          ".github/dependabot.yml", ".github/PULL_REQUEST_TEMPLATE.md",
          ".github/ISSUE_TEMPLATE/bug_report.yml",
          ".github/ISSUE_TEMPLATE/feature_request.yml",
          ".github/ISSUE_TEMPLATE/config.yml",
          "SECURITY.md", "CONTRIBUTING.md", "CODE_OF_CONDUCT.md"]:
    ok(f"repo file present: {f}", (ROOT / f).is_file())
editorconfig = read(".editorconfig")
for token in ["root = true", "charset = utf-8", "end_of_line = lf",
              "insert_final_newline = true", "trim_trailing_whitespace = true"]:
    ok(f".editorconfig enforces '{token}'", token in editorconfig)
gitattributes = read(".gitattributes")
for token in ["* text=auto eol=lf", "*.ps1 text eol=crlf",
              "*.png binary", "*.woff2 binary", "*.pdf binary"]:
    ok(f".gitattributes enforces '{token}'", token in gitattributes)
ci = read(".github/workflows/ci.yml")
ok("CI runs verifier and installer smoke", "tests/verify.py" in ci and "--rollback" in ci)
ok("CI runs skills tests on every OS", "node --test tests/skills.test.js" in ci)
ok("CI syntax-checks the skills CLI", "node --check bin/quorum-skills.js" in ci)
ok("CI matrix covers Linux, Windows, and macOS",
   "ubuntu-latest" in ci and "windows-latest" in ci and "macos-26" in ci)
ok("CI runs PowerShell 7 installer smoke on Unix", "PowerShell 7 installer smoke" in ci)
ok("CI checks PowerShell syntax on all OSes",
   "PowerShell 7 syntax" in ci and "Windows PowerShell 5.1 syntax" in ci)
ok("CI syntax-checks both bash scripts",
   'for script in install/install.sh install/uninstall.sh; do' in ci
   and 'bash -n "$script"' in ci)
ok("CI runs ShellCheck on Linux", "shellcheck install/install.sh install/uninstall.sh" in ci)
ok("CI smoke tests generic fallback agent", "my-custom-agent" in ci)
ok("CI uses least-privilege permissions", "permissions:" in ci and "contents: read" in ci)
publish_wf = read(".github/workflows/publish.yml")
ok("Publish workflow runs on published GitHub releases",
   "release:" in publish_wf and "types: [published]" in publish_wf)
ok("Publish workflow uses npm OIDC trusted publishing",
   "id-token: write" in publish_wf and "npm publish" in publish_wf
   and "NODE_AUTH_TOKEN" not in publish_wf and "npm_token" not in publish_wf.lower())
ok("Publish workflow checks the release tag matches package.json",
   "RELEASE_TAG" in publish_wf and "require('./package.json').version" in publish_wf)
ok("Publish workflow verifies the package before publishing",
   "tests/verify.py" in publish_wf and "npm pack --dry-run" in publish_wf)
ok("Publish workflow runs skills tests before publishing",
   "node --test tests/skills.test.js" in publish_wf)
ok("Publish workflow syntax-checks the skills CLI",
   "node --check bin/quorum-skills.js" in publish_wf)
ok("Publish workflow uses a Node/npm line with trusted publishing support",
   'node-version: "24"' in publish_wf
   and 'registry-url: "https://registry.npmjs.org"' in publish_wf)
for wf_rel in [".github/workflows/ci.yml", ".github/workflows/publish.yml",
               ".github/workflows/pages.yml", ".github/workflows/badges.yml"]:
    wf_text = read(wf_rel)
    uses = re.findall(r"uses:\s*([^\s#]+)", wf_text)
    ok(f"{wf_rel} pins actions to full commit SHAs",
       bool(uses) and all(re.fullmatch(r"[^@\s]+@[0-9a-f]{40}", u) for u in uses))
    ok(f"{wf_rel} disables persisted checkout credentials",
       "persist-credentials: false" in wf_text)
    ok(f"{wf_rel} sets job timeouts", "timeout-minutes:" in wf_text)
dependabot = read(".github/dependabot.yml")
ok("Dependabot covers website npm and GitHub Actions (root has zero deps)",
   dependabot.count('package-ecosystem: "npm"') == 1
   and 'directory: "/website"' in dependabot
   and 'package-ecosystem: "github-actions"' in dependabot)
ok("Dependabot groups routine dependency updates without hiding majors",
   dependabot.count("groups:") == 2
   and "website-updates:" in dependabot
   and "github-actions:" in dependabot
   and 'dependency-name: "@types/node"' in dependabot)
matrix_doc = read("docs/compatibility-matrix.md")
for tok in ["Windows", "macOS", "Linux", "PowerShell 7", "unverified", "ubuntu-latest", "macos-26", "windows-latest"]:
    ok(f"compatibility-matrix covers platform token '{tok}'", tok in matrix_doc)
for tok in ["Platforms and shells", "Windows", "macOS", "Linux", "pwsh", "Git Bash", "WSL", "USERPROFILE"]:
    ok(f"installation.md covers platform token '{tok}'", tok in inst_doc)
pkg_obj = json.loads(read("package.json"))
ok("package has author and repository metadata",
   "author" in pkg_obj and "repository" in pkg_obj and "bugs" in pkg_obj)
ok("README links contributing and security docs",
   "CONTRIBUTING.md" in readme_text and "SECURITY.md" in readme_text)
gitignore = read(".gitignore")
for pat in ["node_modules/", "*.tgz", ".env", "__pycache__/", ".DS_Store",
            "*.quorum-bak.*", ".quorum/", "dist-badges/", ".opencode/", ".agents/",
            ".github/skills/", ".github/modernize/", "website/out/", "website/.next/",
            "/AGENTS.md"]:
    ok(f".gitignore covers {pat}", pat in gitignore)
prepush = read(".githooks/pre-push")
ok("pre-push guard blocks direct main pushes",
   "refs/heads/main" in prepush and "core.hooksPath .githooks" in prepush)
for _bench_rel in ["benchmarks/README.md", "benchmarks/RESULTS.md",
                    "benchmarks/ground-truth.json", "benchmarks/score.mjs",
                    "benchmarks/results/baseline.json", "benchmarks/results/quorum.json",
                    "benchmarks/results/scores.json"]:
    ok(f"benchmark artifact exists: {_bench_rel}", (ROOT / _bench_rel).is_file())
inspection = " ".join(read("references/whole-product-inspection.md").lower().split())
for token in ["git ls-files -ci --exclude-standard", "secret scanning",
              "dependabot", "branch protection", "pinned to full commit shas",
              "read-only audit", "unknown"]:
    ok(f"whole-product-inspection covers repository hygiene best practice '{token}'",
       token in inspection)
post_verification = " ".join(read("references/post-implementation-verification.md").lower().split())
for token in ["repository hygiene", "git ls-files -ci --exclude-standard",
              "least privilege", "pinned actions", "secret scanning",
              "dependency automation"]:
    ok(f"post-implementation-verification covers repository hygiene '{token}'",
       token in post_verification)
for doc_rel, token in [
    ("references/post-implementation-verification.md", "repository hygiene"),
    ("references/post-implementation-verification.md", "git ls-files -ci --exclude-standard"),
    ("references/whole-product-inspection.md", "## repository hygiene"),
    ("references/implementation.md", "git ls-files -ci --exclude-standard"),
]:
    ok(f"{doc_rel} enforces repository hygiene ({token})", token.lower() in read(doc_rel).lower())
ok("stale static sitemap duplicate removed",
   not (ROOT / "website" / "public" / "sitemap.txt").exists())

# 13. README visuals (animated banner + custom Warp badges)
import xml.etree.ElementTree as ET

def check_warp_badge(btxt: str, name: str, kind: str) -> None:
    ok(f"{kind} badge uses label icon instead of dot: {name}",
       'class="icon"' in btxt and '<circle cx="23" cy="22" r="4"' not in btxt)
    ok(f"{kind} badge uses Warp plate style: {name}",
       'rx="4"' in btxt and '#2b2622' in btxt and "linearGradient" not in btxt
       and "url(#" not in btxt)

banner_p = ROOT / ".github" / "badges" / "banner.gif"
ok("animated GIF banner exists", banner_p.is_file())
if banner_p.is_file():
    gif = banner_p.read_bytes()
    ok("banner is a GIF89a image", gif[:6] in (b"GIF89a", b"GIF87a"))
    ok("banner is 1200x320",
       len(gif) >= 10 and int.from_bytes(gif[6:8], "little") == 1200
       and int.from_bytes(gif[8:10], "little") == 320)
    ok("banner loops forever (NETSCAPE2.0)", b"NETSCAPE2.0" in gif)
    ok("banner is lightweight (<1.5 MB)", 0 < len(gif) < 1_500_000, f"{len(gif)} bytes")
ok("stale neon banner.svg removed", not (ROOT / ".github" / "badges" / "banner.svg").exists())

# Animated Quorum mark on the website (same timeline/palette as the banner).
motion_clock = read("website/lib/motion-clock.ts")
ok("website has one display-synced frame clock tuned for 144 Hz",
   "TARGET_REFRESH_HZ = 144" in motion_clock
   and "requestAnimationFrame" in motion_clock
   and "export function onAnimationFrame" in motion_clock)
mark_tsx = read("website/components/ui/QuorumMark.tsx")
ok("website has animated five-seat Quorum mark",
   bool(mark_tsx) and "use client" in mark_tsx and "data-seat" in mark_tsx
   and "onAnimationFrame" in mark_tsx)
bg_tsx = read("website/components/InteractiveBackground.tsx")
ok("cursor spotlight sticks to a still pointer",
   bool(bg_tsx) and "lastMove" not in bg_tsx
   and "now - pointer.lastMove > 3200" not in bg_tsx
   and "const idle = !pointer.real" in bg_tsx)
ok("interactive background uses the shared frame clock",
   "onAnimationFrame" in bg_tsx and "TARGET_FRAME_MS" in bg_tsx
   and "requestAnimationFrame" not in bg_tsx)
ok("animated mark mirrors banner timing and palette",
   all(tok in mark_tsx for tok in ["const DURATION = 5", "const STAGE_DUR = 0.72",
                                   "#302b27", "#39332e", "#8f877d"]))
ok("website mark respects reduced motion",
   "usePrefersReducedMotion" in mark_tsx and "STATIC_HOLD" in mark_tsx)
smooth_tsx = read("website/components/ui/SmoothScroll.tsx")
ok("smooth scroll uses the shared frame clock",
   "onAnimationFrame" in smooth_tsx
   and "cancelAnimationFrame" not in smooth_tsx)
for comp in ["website/components/SiteNav.tsx", "website/components/Footer.tsx",
             "website/app/not-found.tsx"]:
    comp_src = read(comp)
    ok(f"{comp} uses animated Quorum mark",
       "QuorumMark" in comp_src and 'crest.png' not in comp_src)

# Custom desktop cursor: arrow, pointing hand, I-beam and crosshair shapes,
# contrast-picked brand tones, shared frame clock, native touch/pen fallback.
cursor_tsx = read("website/components/ui/CustomCursor.tsx")
cursor_css = read("website/app/globals.css")
layout_tsx = read("website/app/layout.tsx")
theme_toggle_tsx = read("website/components/ui/ThemeToggle.tsx")
cursor_block = cursor_css.split("/* Custom cursor", 1)[-1].split("@keyframes aurora-drift", 1)[0]
ok("custom cursor uses solid shapes with no cutout dots",
   "use client" in cursor_tsx
   and "M1.8 1.8 L1.8 23 L7 18.1 L10.5 25.8 L14.1 24.2 L10.7 16.5 L17.8 16.5 Z\"" in cursor_tsx
   and "M4.4 8.4" not in cursor_tsx
   and "fillRule=\"evenodd\"" not in cursor_tsx
   and "<rect x=\"12.6\" y=\"16.4\"" not in cursor_tsx
   and '<rect className="custom-cursor-seat" x="10.4" y="12.4"' in cursor_tsx
   and "custom-cursor-seat" in cursor_tsx
   and "custom-cursor-ring" not in cursor_tsx
   and "custom-cursor-dot" not in cursor_tsx
   and "border-radius" not in cursor_block)
ok("custom cursor includes pointing hand, I-beam and crosshair shapes",
   all(tok in cursor_tsx for tok in [
       "custom-cursor-arrow", "custom-cursor-pointer",
       "custom-cursor-text", "custom-cursor-crosshair",
       "HAND_MASK_ID", 'maskUnits="userSpaceOnUse"',
       'viewBox="0 0 16 28"',
       "M4.4 3.4 H11.6 M8 3.4 V24.6 M4.4 24.6 H11.6",
       "M12 3.2 V24.8 M3.2 14 H20.8",
   ]))
ok("custom cursor resolves pointer, text, crosshair and override shapes",
   all(tok in cursor_tsx for tok in [
       'cursor === "pointer"', 'cursor === "crosshair"',
       'cursor === "text" || cursor === "vertical-text"',
       "SHAPE_OVERRIDE_ATTR", "TEXT_ENTRY_SELECTOR", "INTERACTIVE_FALLBACK",
       "caretPositionFromPoint", "caretRangeFromPoint",
       "[type='checkbox']",
   ]))
ok("custom cursor only shows the I-beam over rendered text line boxes",
   all(tok in cursor_tsx for tok in [
       "isOverSelectableText(top, px, py)", "selectNodeContents(node)",
       "getClientRects()", "top.contains(parent)", "parent.contains(top)",
   ]))
ok("site has features section and no scoring-benchmark section",
   (ROOT / "website" / "components" / "Features.tsx").is_file()
   and not (ROOT / "website" / "components" / "Pillars.tsx").exists()
   and "FEATURES" in read("website/lib/content.ts")
   and "#features" in read("website/lib/content.ts")
   and "Scored honestly" not in read("website/app/page.tsx")
   and '"Pillars"' not in read("website/app/page.tsx"))
ok("custom cursor flips cream/brown by sampled surface contrast",
   "elementsFromPoint" in cursor_tsx
   and "CREAM = [247, 245, 240]" in cursor_tsx
   and "BROWN = [43, 38, 34]" in cursor_tsx
   and "function contrast(" in cursor_tsx
   and "pickTone" in cursor_tsx)
ok("custom cursor uses shared frame clock and native fallback",
   "onAnimationFrame" in cursor_tsx
   and "requestAnimationFrame" not in cursor_tsx
   and 'event.pointerType !== "mouse"' in cursor_tsx
   and "SUSPEND_EVENT" in cursor_tsx and "RESUME_EVENT" in cursor_tsx)
ok("custom cursor is mounted site-wide", "CustomCursor" in layout_tsx or "DeferredCursor" in layout_tsx)
ok("custom cursor CSS hides native only while active and respects reduced motion",
   all(tok in cursor_block for tok in [
       ".custom-cursor-arrow", ".custom-cursor-pointer",
       ".custom-cursor-text", ".custom-cursor-crosshair",
       ".custom-cursor-shape", ".custom-cursor-seat",
       '.custom-cursor[data-shape="pointer"] .custom-cursor-pointer',
       "html.has-custom-cursor .custom-cursor",
       "prefers-reduced-motion: reduce", "transition: none",
       "max-width: none",
   ]))
ok("custom cursor hides the native cursor inline without shadowing its own shape lookup",
   "setProperty(\"cursor\", \"none\", \"important\")" in cursor_tsx
   and "cursor: none !important" not in cursor_block
   and "getComputedStyle(top).cursor" in cursor_tsx)
ok("custom cursor glyphs stay anchored at their hot spots",
   all(tok in cursor_block for tok in [
       "transform-origin: 1.8px 1.8px",
       "transform-origin: 7.65px 2.2px",
       "transform-origin: 8px 14px",
       "transform-origin: 12px 14px",
       "left: -7.65px", "top: -14px", "left: -12px",
   ]))
suspend_at = theme_toggle_tsx.find("window.dispatchEvent(new Event(SUSPEND_CURSOR_EVENT))")
resume_at = theme_toggle_tsx.find("window.dispatchEvent(new Event(RESUME_CURSOR_EVENT))")
transition_at = theme_toggle_tsx.find("doc.startViewTransition(apply)")
ok("theme View Transition parks and resumes the custom cursor",
   suspend_at != -1 and resume_at != -1 and transition_at != -1
   and suspend_at < transition_at
   and "transition.finished.finally" in theme_toggle_tsx)
ok("website README documents the custom cursor",
   "**Custom cursor:**" in read("website/README.md"))

badge_files = ["license.svg", "agents.svg", "node.svg",
               "platforms.svg", "prs.svg", "stages.svg", "docs.svg"]
for b in badge_files:
    p = ROOT / ".github" / "badges" / b
    ok(f"badge asset exists: {b}", p.is_file())
    if p.is_file():
        try:
            svg_root = ET.parse(p).getroot()
            ok(f"badge SVG is valid XML: {b}", svg_root.tag.endswith("svg"))
        except ET.ParseError as e:
            ok(f"badge SVG is valid XML: {b}", False, str(e))
        check_warp_badge(p.read_text(encoding="utf-8", errors="replace"), b, "static")
readme_all = read("README.md")
ok("README uses animated GIF banner", "badges/banner.gif" in readme_all)
ok("README has no stale banner.svg reference", "badges/banner.svg" not in readme_all)
ok("README links all custom badges",
   all(f"badges/{b}" in readme_all for b in badge_files))
ok("README has expanded badge set", readme_all.count("<img src=") >= 14)
dynamic_badges = ["ci.svg", "codeql.svg", "release.svg", "downloads.svg", "stars.svg",
                  "forks.svg", "issues.svg", "commit.svg", "contributors.svg"]
for b in dynamic_badges:
    p = ROOT / ".github" / "badges" / b
    ok(f"dynamic badge asset exists on main: {b}", p.is_file())
    if p.is_file():
        try:
            svg_root = ET.parse(p).getroot()
            ok(f"dynamic badge SVG is valid XML: {b}", svg_root.tag.endswith("svg"))
        except ET.ParseError as e:
            ok(f"dynamic badge SVG is valid XML: {b}", False, str(e))
        btxt = p.read_text(encoding="utf-8", errors="replace")
        check_warp_badge(btxt, b, "dynamic")
        aria = re.search(r'aria-label="([^"]+)"', btxt)
        visible = re.findall(r">([^<>]+)</text>", btxt)
        ok(f"dynamic badge visible value matches aria-label: {b}",
           bool(aria) and len(visible) >= 2
           and visible[-1] == aria.group(1).split(": ", 1)[-1])
        if b == "downloads.svg":
            ok("downloads badge shows a numeric count", bool(aria)
               and bool(re.fullmatch(r"DOWNLOADS: [\d,]+", aria.group(1))))
ok("README uses custom dynamic badges from main",
   all(f"badges/{b}" in readme_all for b in dynamic_badges))
ok("README dynamic badge URLs are cache-busted with VERSION (except live downloads)",
   all(f"badges/{b}?v={ver}" in readme_all
       for b in dynamic_badges if b != "downloads.svg"))
ok("README downloads badge is the live Pages-served badge",
   "https://beso1227.github.io/quorum/badges/downloads.svg" in readme_all)
ok("README has no badge URLs on another branch",
   not re.search(r"(?:raw\.githubusercontent\.com|github\.com)/Beso1227/quorum/"
                 r"(?!main/)[A-Za-z0-9._/-]*?badges?/", readme_all))
ok("README uses renamed repository URLs",
   "Beso1227/quorum" in readme_all and "github.com/Beso1227/quorum" in readme_all)
ok("README has no third-party shields.io images", "img.shields.io" not in readme_all)
ok("README downloads badge links to npm package",
   "badges/downloads.svg" in readme_all
   and "https://www.npmjs.com/package/@bhany_24/quorum" in readme_all)
ok("README badges are organized into balanced centered rows",
   readme_all.count('<p align="center">') >= 6)
render_script = ROOT / ".github" / "scripts" / "render_badges.py"
ok("dynamic badge renderer exists", render_script.is_file())
badges_wf = ROOT / ".github" / "workflows" / "badges.yml"
ok("badges workflow exists", badges_wf.is_file())
if badges_wf.is_file():
    wf_text = badges_wf.read_text(encoding="utf-8", errors="replace")
    ok("badges workflow reacts to CI and CodeQL",
       'workflows: ["CI", "CodeQL"]' in wf_text)
    ok("badges workflow validates rendering on main",
       "render_badges.py" in wf_text and "refs/heads/badges" not in wf_text
       and "HEAD:main" not in wf_text)
    ok("badges workflow is read-only", "contents: read" in wf_text and "contents: write" not in wf_text)
pages_wf = ROOT / ".github" / "workflows" / "pages.yml"
ok("Website workflow regenerates the live downloads badge daily",
   pages_wf.is_file()
   and 'cron: "23 4 * * *"' in pages_wf.read_text(encoding="utf-8", errors="replace")
   and "render_badges.py" in pages_wf.read_text(encoding="utf-8", errors="replace")
   and "website/out/badges/downloads.svg" in pages_wf.read_text(encoding="utf-8", errors="replace"))
if render_script.is_file():
    import subprocess
    proc = subprocess.run([sys.executable, str(render_script), "--self-test"],
                          capture_output=True, text=True, timeout=60)
    ok("dynamic badge renderer self-test passes", proc.returncode == 0,
       (proc.stderr or proc.stdout).strip()[:200])
    src = render_script.read_text(encoding="utf-8", errors="replace")
    ok("dynamic badge renderer matches Warp plate design",
       'rx="4"' in src and 'CARBON = "#2b2622"' in src and "<linearGradient" not in src)
    ok("dynamic badge renderer uses label icons",
       'class="icon"' in src and "ICONS" in src and '<circle cx="23" cy="22" r="4" fill="{dot}"/>' not in src)
    ok("dynamic badge renderer fetches npm weekly downloads",
       "api.npmjs.org/downloads/point/last-week/" in src
       and '"DOWNLOADS"' in src and '"downloads.svg"' in src)
sp_svg = ROOT / ".github" / "badges" / "social-preview.svg"
sp_png = ROOT / ".github" / "badges" / "social-preview.png"
ok("social preview SVG exists", sp_svg.is_file())
if sp_svg.is_file():
    try:
        svg_root = ET.parse(sp_svg).getroot()
        ok("social preview SVG is valid XML", svg_root.tag.endswith("svg"))
    except ET.ParseError as e:
        ok("social preview SVG is valid XML", False, str(e))
ok("social preview PNG exists", sp_png.is_file())
if sp_png.is_file():
    raw = sp_png.read_bytes()
    ok("social preview PNG signature", raw[:8] == b"\x89PNG\r\n\x1a\n")
    w = int.from_bytes(raw[16:20], "big")
    h = int.from_bytes(raw[20:24], "big")
    ok("social preview PNG is 1280x640", (w, h) == (1280, 640), f"{w}x{h}")
    if sp_svg.is_file():
        embedded = base64.b64encode(raw).decode("ascii")
        ok("social preview SVG embeds the current PNG",
           f"data:image/png;base64,{embedded}" in sp_svg.read_text(encoding="utf-8", errors="replace"))
og_png = ROOT / "website" / "public" / "og.png"
ok("website OG image exists", og_png.is_file())
if og_png.is_file():
    raw = og_png.read_bytes()
    ok("website OG PNG signature", raw[:8] == b"\x89PNG\r\n\x1a\n")
    w = int.from_bytes(raw[16:20], "big")
    h = int.from_bytes(raw[20:24], "big")
    ok("website OG PNG is 1200x630", (w, h) == (1200, 630), f"{w}x{h}")
gsc_file = ROOT / "website" / "public" / "googleaabd628b0397ed69.html"
ok("Google Search Console verification file exists", gsc_file.is_file())
if gsc_file.is_file():
    ok("Google Search Console verification file matches token",
       gsc_file.read_text(encoding="utf-8") ==
       "google-site-verification: googleaabd628b0397ed69.html")
pages_wf = read(".github/workflows/pages.yml")
ok("website workflow lowercases canonical site URL",
   "NEXT_PUBLIC_SITE_URL=https://${GITHUB_REPOSITORY_OWNER,,}.github.io/" in pages_wf)
ok("website workflow scopes Pages write permissions to deploy job",
   pages_wf.count("pages: write") == 1 and pages_wf.count("id-token: write") == 1
   and "deploy:" in pages_wf
   and pages_wf.index("deploy:") < pages_wf.index("pages: write"))

# 12. MIT license (free for all)
lic = read("LICENSE")
ok("LICENSE is MIT text",
   lic.startswith("MIT License") and "Permission is hereby granted, free of charge" in lic)
ok("LICENSE names the owner", "Copyright (c) 2026 Basem Hany (Beso1227)" in lic)
ok("LICENSE contains no AGPL text", "GNU AFFERO GENERAL PUBLIC LICENSE" not in lic)
ok("package license is MIT", pkg_obj.get("license") == "MIT")
ok("README documents MIT license", "MIT License" in readme_text and "LICENSE" in readme_text)
ok("CONTRIBUTING documents MIT contributions",
   "MIT" in read("CONTRIBUTING.md") and "no CLA" in read("CONTRIBUTING.md"))
for gone in ["NOTICE", "LICENSING.md", "COMMERCIAL-LICENSE.md", "TRADEMARK.md",
             "legal/ICLA.md", "legal/CCLA.md"]:
    ok(f"dual-license file removed: {gone}", not (ROOT / gone).exists())
inst_sh = read("install/install.sh")
inst_ps = read("install/install.ps1")
ok("bash installer copies LICENSE", "cp \"$SRC/LICENSE\"" in inst_sh)
ok("PowerShell installer copies LICENSE", "Copy-Item $licSrc" in inst_ps)
ok("package files whitelist has no legal dir", "legal/" not in pkg_obj.get("files", []))
ok("CHANGELOG documents MIT relicensing",
   "Relicensed back to the **MIT License**" in read("CHANGELOG.md"))

# 14. Quorum Skills (Stage 1)
ok("bin dispatches skills subcommand", "argv[0] === 'skills'" in binjs and "lib/skills/cli.js" in binjs)
ok("bin help documents skills setup", "skills setup --agent opencode" in binjs)
ok("package files include lib/ and host/",
   "lib/" in pkg_obj.get("files", []) and "host/" in pkg_obj.get("files", []))
ok("package test runs skills tests", "tests/skills.test.js" in pkg_obj.get("scripts", {}).get("test", ""))
for tok in ["Bare `@quorum`", "Never ask an entry question", "manager mode",
            "references/skill-manager.md", "Instruction precedence"]:
    ok(f"SKILL.md entry covers '{tok}'", tok in skill)
sm_ref = read("references/skill-manager.md")
for tok in ["Never hand-edit", "--yes", "--confirm-purge", "catalog.md", "NO_MATCH",
            "unverified", "quorum-skills.js", "quorum-skill-manager", "numbered",
            "Cancellation stops cleanly", "roots", "inspect", "disable", "enable", "remove"]:
    ok(f"skill-manager reference covers '{tok}'", tok in sm_ref)
ok("references/skill-manager.md documents router-free manager",
   "router" not in sm_ref.lower())
manager_tpl = read("host/shared/manager-skill/SKILL.md")
for tok in ["quorum-skill-manager", "Do not use for auditing", "project code",
            "quorum-skills.js", "--confirm-purge", "Never hand-edit",
            "roots", "list", "inspect", "disable", "enable",
            "npx @bhany_24/quorum skills setup"]:
    ok(f"manager template covers '{tok}'", tok.lower() in manager_tpl.lower())
ok("manager template has no router references", "router" not in manager_tpl.lower())
rules_tpl = read("host/shared/rules.md")
for tok in ["Skill management:", "quorum-skill-manager", "global",
            "project-local", "custom", "in place"]:
    ok(f"rules template covers '{tok}'", tok in rules_tpl)
ok("rules template has no router references", "router" not in rules_tpl.lower())
ok("legacy router files removed from host templates",
   not (ROOT / "host" / "fallback-router").exists()
   and not (ROOT / "host" / "opencode" / "router-agent.md").exists()
   and not (ROOT / "host" / "opencode" / "plugin.js").exists())
ok("install.sh copies owned skills runtime",
   "install_skills_runtime" in inst_sh and "runtime install --source" in inst_sh)
ok("install.ps1 copies owned skills runtime",
   "Install-QuorumSkillsRuntime" in inst_ps and "runtime install --source" in inst_ps)
uninst_sh = read("install/uninstall.sh")
uninst_ps = read("install/uninstall.ps1")
ok("uninstall.sh removes only owned skills runtime",
   "remove_skills_runtime" in uninst_sh and "quorum-skills-runtime:owned" in uninst_sh
   and "quorum-skill-manager:owned" in uninst_sh
   and "quorum-skill-router" not in uninst_sh)
ok("uninstall.ps1 removes only owned skills runtime",
   "Remove-QuorumSkillsRuntime" in uninst_ps and "quorum-skills-runtime:owned" in uninst_ps
   and "quorum-skill-manager:owned" in uninst_ps
   and "quorum-skill-router" not in uninst_ps)
sm_doc = read("docs/skill-manager.md")
for tok in ["Preview by default", "--yes", "skill-vault", "--keep", "eject",
            "NO_MATCH", "unverified", "heuristic", "--confirm-purge",
            "roots", "list", "inspect", "disable", "enable", "remove", "discover"]:
    ok(f"docs/skill-manager.md covers '{tok}'", tok.lower() in sm_doc.lower())
ok("docs/skill-manager.md documents native-first opt-in flags",
   "native-first" in sm_doc.lower() and "--vault" in sm_doc
   and "--experimental-router" not in sm_doc
   and "router" not in sm_doc.lower())
ok("README links skill-manager docs", "docs/skill-manager.md" in read("README.md"))
ok("installation docs link skill-manager docs", "skill-manager.md" in read("docs/installation.md")
   and "~/.quorum/bin/quorum-skills.js" in read("docs/installation.md"))
ok("architecture covers skills core",
   "lib/skills/" in read("docs/architecture.md") and "host/shared/" in read("docs/architecture.md"))
ok("agent-support covers skill management tiers",
   "Skill management (Stage 1" in read("docs/agent-support.md")
   and "quorum-skill-manager" in read("docs/agent-support.md")
   and "router" not in read("docs/agent-support.md").lower())
ok("compatibility matrix covers Stage 1 skill support",
   "Skill management support (Stage 1)" in matrix
   and "quorum-skill-manager" in matrix and "unverified" in matrix.lower()
   and "router" not in matrix.lower())
ok("CHANGELOG documents Quorum Skills", "Quorum Skills (Stage 1" in read("CHANGELOG.md"))
bench_js = read("tests/skill-bench.js")
for tok in ["--native-home", "--quorum-home", "--model", "run",
            "session", "export", "--standalone", "baseline", "route", "load", "no-match",
            "prompt", "input + cache read", "Do not commit"]:
    ok(f"skill benchmark script covers '{tok}'", tok in bench_js)
ok("skill benchmark script is syntax-checked in CI",
   "node --check tests/skill-bench.js" in ci)
ok("skill benchmark docs explain reproduction and limits",
   "Measured impact and reproduction" in sm_doc
   and "tests/skill-bench.js" in sm_doc
   and "not a claim of universal savings" in sm_doc)
ok("README advertises measured skill impact with limits",
   "Measured across isolated native and Quorum OpenCode profiles" in read("README.md")
   and "not a general guarantee" in read("README.md")
   and "docs/skill-manager.md#measured-impact-and-reproduction" in read("README.md"))
ok("tests/README documents skill-bench profile setup",
   "skill-context benchmark" in read("tests/README.md")
   and "NATIVE_HOME" in read("tests/README.md")
   and "QUORUM_HOME" in read("tests/README.md"))
try:
    bench_snap = json.loads(read("docs/benchmarks/opencode-hy4-flash-free-2026-12-26.json"))
    aggs = bench_snap.get("aggregates", {})
    ok("benchmark snapshot has all four conditions",
       set(aggs) == {"baseline", "route", "load", "no-match"})
    ok("benchmark snapshot records medians and deltas",
       all(aggs[c]["native"]["medianPromptTokens"]
           and aggs[c]["quorum"]["medianPromptTokens"]
           and "promptDeltaPct" in aggs[c] for c in aggs))
    ok("benchmark snapshot delta matches medians",
       all(round((aggs[c]["quorum"]["medianPromptTokens"] - aggs[c]["native"]["medianPromptTokens"])
                 / aggs[c]["native"]["medianPromptTokens"] * 100, 1) == aggs[c]["promptDeltaPct"]
           for c in aggs))
except Exception as exc:  # noqa: BLE001
    ok("benchmark snapshot valid JSON", False, str(exc))
ok("CHANGELOG mentions reproducible skill benchmark",
   "tests/skill-bench.js" in read("CHANGELOG.md")
   and "docs/benchmarks/opencode-hy4-flash-free-2026-12-26.json" in read("CHANGELOG.md"))
for mod in ["lib/skills/cli.js", "lib/skills/vault.js", "lib/skills/runtime.js", "bin/quorum-skills.js"]:
    ok(f"runtime ownership marker present: {mod}",
       "quorum-skills-runtime:owned" in read(mod))

print("STRUCTURAL CHECKS ONLY — behavioural coverage lives in tests/skills.test.js (node --test)")
print(f"PASS: {len(PASS)}   FAIL: {len(FAIL)}")
for f in FAIL:
    print("  FAIL:", f)
sys.exit(1 if FAIL else 0)
