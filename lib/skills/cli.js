// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const path = require('path');
const {
  parseArgs,
  getVaultRoot,
  getQuorumHome,
  getRuntimeRoot,
  getSourceRoot,
  getRuntimeVersion,
  getHome,
  exists,
  readJson,
  normalizeText,
  validateSkillId,
  isInstalledRuntime,
  removePath,
  warn
} = require('./util');
const {
  vaultPaths,
  ensureVault,
  loadManifest,
  saveManifest,
  loadState,
  saveState,
  withLock,
  scanCandidates,
  scanAndAdopt,
  acceptIncoming,
  setEnabled,
  isDisabled,
  isVaultMode,
  removeSkill,
  ejectSkill,
  inspectEntry,
  listInventory
} = require('./vault');
const { buildIndex } = require('./catalog');
const { searchIndex, formatCandidate } = require('./search');
const { addSkill, updateSkill, updateNativeSkill, listChanged, listSourceSkills } = require('./sources');
const registry = require('./registry');
const { listSnapshots, recoverSnapshot } = require('./backup');
const { auditSkill } = require('./audit');
const { runDoctor } = require('./doctor');
const { buildReport, formatReport } = require('./report');
const { opencodePaths, globalSkillRoots, projectSkillRoots } = require('./hosts');
const routing = require('./routing');
const descriptions = require('./descriptions');
const skillspector = require('./skillspector');
const cliBundle = require('./cli-bundle');
const { runCheck } = require('./check');
const {
  installOpenCodeBundle,
  disableOpenCodeBundle,
  enableOpenCodeBundle,
  removeOpenCodeBundle,
  installGenericBundle,
  disableGenericBundle,
  enableGenericBundle,
  removeGenericBundle,
  hostStatus
} = require('./opencode');
const { installRuntime, removeRuntime, runtimeStatus } = require('./runtime');
const discover = require('./discover');

const HELP = `Quorum Skills — professional local/global skill manager (native-first; vault opt-in)

Usage:
  npx @bhany_24/quorum skills <command> [options]
  node <home>/.quorum/bin/quorum-skills.js <command> [options]

Discovery options (accepted by roots/list/inspect/enable/disable/remove/search/audit/doctor/report):
  --project DIR        Project directory for project-local skill roots (default: cwd)
  --root DIR           Restrict to (or operate in) a specific skill root; repeatable
  --scope S            Filter native skills: global | project | custom
  --host H             Filter native skills: opencode, agents-compat, codex, cursor, ...
  --disabled           Include disabled native skills (list/search)
  --all                Include everything (list/audit)

Commands:
  setup --agent opencode|generic [options]   Preview, then install host files (native-first by default)
      generic options: --skill-dir DIR --instructions-file FILE --rule-file FILE
      setup options:   --vault --native --keep ID[,ID] [--root DIR ...] --dry-run --yes
      Native-first (default): skills stay in their local/global roots and are managed in place.
      --vault: opt in to moving global skills into the local vault.
      --native: explicitly switch back to native-first (eject vaulted skills first).
  roots [list] [--json]                      List discovered local/global/custom skill roots and counts
  roots add <dir> [--host H] [--label L] [--yes]
                                             Register a custom skill root (preview by default)
  roots remove <dir> [--yes]                 Unregister a custom skill root
  list [--scope S] [--host H] [--root DIR] [--disabled] [--native] [--vault] [--json]
                                             Inventory of native discovered skills (in place) and vaulted skills
  inspect <id|path> [--scope S] [--host H] [--root DIR] [--json]
                                             Metadata, origin, files, health and heuristic audit summary
  add <local-path|git-url> [--ref REF] [--path SUBPATH] [--skill ID] [--id ID]
      [--to DIR] [--keep] [--keep-dir DIR] [--scope global|project] [--project DIR] [--host H] [--baseline FILE] [--skip-scan] [--dry-run] [--yes]
                                             SkillSpector-gated install: --to DIR or --scope host root
                                             (native, discoverable now, routing refreshed) or vault (not discoverable)
                                             Sources: owner/repo@skill, owner/repo@ref --skill name, git URLs, local paths; --list previews a source; -g/-a/-s alias --global/--host/--skill
  update [id] [--check] [--yes]              Explicit git-sourced refresh for vaulted or --to-installed skills
  enable <id|path> [--scope S] [--host H] [--root DIR] [--native|--vault] --yes
  disable <id|path> [--scope S] [--host H] [--root DIR] [--native|--vault] --yes
                                             Enable/disable native skill in place (SKILL.md rename)
                                             or toggle a vaulted skill
  remove <id|path> [--scope S] [--host H] [--root DIR] [--native|--vault]
      [--purge --confirm-purge] [--yes]      Back up, move to trash; purge only on second confirmation
  search "<query>" [--limit 5] [--scope S] [--host H] [--root DIR] [--disabled]
      [--native|--vault] [--json]            Local deterministic shortlist across native roots + vault
  find [query] [--owner OWNER] [--json]           Search skills.sh for installable skills (prints quorum install commands)
  check [--json] [--no-probe] [--timeout MS]      Health-check skills, MCPs (live probes), plugins, runtime, and scanner
  audit <id|path>|--all [--scope S] [--host H] [--root DIR] [--json]
                                             Read-only heuristic safety scan (not proof)
  doctor [--scope S] [--host H] [--root DIR] [--json]
                                             Roots, duplicates, schema, locks, hashes, ownership, rule blocks, git, routing coverage, description triggers; --fix repairs descriptions, --strict makes trigger warnings errors
  report [--scope S] [--host H] [--root DIR] [--json]
                                             Rough prompt "x-ray" token and discovery report
  sync [--yes] [--accept-incoming ID] [--root DIR ...]
                                             Refresh routing blocks in detected hosts' instructions files (native-first); vault mode also re-scans/adopts. --fix-descriptions repairs trigger language; --project DIR scopes project routing
  eject [id] [--yes]                         Move vaulted skill(s) back to recorded host origins
  backups [--json]                           List vault snapshots
  recover <snapshot-id> [--yes]              Restore a snapshot (backs up current state first)
  host status [opencode|generic] [--json]    Host mechanism tier, owned files, verification status
  host install opencode|generic [options] [--yes]
  host enable|disable|remove opencode|generic [--yes]
  runtime status | install [--source DIR] [--yes] | remove [--dry-run] [--yes]
                                             Installed runtime under ~/.quorum/bin and ~/.quorum/lib

Safety:
  - Preview is the default. Mutating commands change nothing without --yes.
  - Backups are kept (newest three) before replace/destructive actions.
  - Native-first: global/local skills remain in their host roots and are managed in place.
  - Vaulting is opt-in with --vault (setup) or a vault add.
  - Disabled native skills are renamed to SKILL.md.quorum-disabled so hosts skip them.
  - Never runs scripts inside a skill. Network is used only for explicit git add/update.
`;

function out(msg) {
  process.stdout.write(`${msg}\n`);
}

function fail(msg) {
  process.stderr.write(`[Quorum skills] Error: ${msg}\n`);
}

function flagValue(args, name, fallback) {
  const v = args.flags[name];
  if (v === undefined || v === true || v === '') return fallback;
  return v;
}

function flagList(args, name) {
  const raw = args.multi[name] || [];
  const values = [];
  for (const v of raw) {
    if (typeof v !== 'string' || !v) continue;
    for (const part of v.split(',')) {
      const t = part.trim();
      if (t) values.push(t);
    }
  }
  return [...new Set(values)];
}

function flagOn(args, name) {
  return args.flags[name] === true || args.flags[name] === 'true';
}

function expandPath(p) {
  if (!p) return p;
  let value = String(p);
  if (value === '~' || value.startsWith('~/') || value.startsWith('~\\')) {
    value = path.join(getHome(), value.slice(2));
  }
  return path.resolve(value);
}

function isPathLike(input) {
  return typeof input === 'string' && (input.includes('/') || input.includes('\\')
    || input.startsWith('~') || input.startsWith('.') || exists(expandPath(input)));
}

function discoveryOptions(args, extra) {
  const opts = { ...(extra || {}) };
  const project = flagValue(args, '--project', null) || args.projectDir || null;
  if (project) opts.projectDir = expandPath(project);
  const roots = flagList(args, '--root').map(expandPath);
  if (roots.length) {
    opts.customRoots = roots.map((p) => ({ path: p, host: 'custom', scope: 'custom' }));
    opts.onlyRoots = roots;
  }
  return opts;
}

function pathFilters(args) {
  const roots = flagList(args, '--root').map(expandPath);
  return {
    scope: flagValue(args, '--scope', null),
    host: flagValue(args, '--host', null),
    roots
  };
}

function filterNativeSkills(skills, args, opts) {
  const o = opts || {};
  const filters = pathFilters(args);
  return discover.filterSkills(skills, {
    scope: filters.scope,
    host: filters.host,
    roots: filters.roots,
    includeDisabled: o.includeDisabled !== undefined ? o.includeDisabled : true,
    disabledOnly: Boolean(o.disabledOnly),
    excludeReserved: Boolean(o.excludeReserved)
  });
}

function findVaultId(root, id) {
  const manifest = loadManifest(root);
  if (!id) return null;
  if (manifest.entries[id]) return id;
  const matches = Object.keys(manifest.entries).filter((k) => k.toLowerCase() === String(id).toLowerCase());
  return matches.length === 1 ? matches[0] : null;
}

function findNativeMatches(root, args, id, scan) {
  const s = scan || discover.scanSkills(discoveryOptions(args));
  return filterNativeSkills(s.skills, args, { includeDisabled: true })
    .filter((x) => x.id.toLowerCase() === String(id).toLowerCase());
}

function ambiguousError(id, matches) {
  const lines = matches.map((m) => `  - ${m.path} [${m.scope}/${m.host}]`).join('\n');
  return new Error(`Skill '${id}' exists in multiple roots; select one with --root DIR, --scope, --host, or pass the path:\n${lines}`);
}

function resolveSkill(root, args, scan) {
  const input = args._[1];
  if (!input) throw new Error('A skill id or path is required.');
  const discovered = scan || discover.scanSkills(discoveryOptions(args));
  if (isPathLike(input)) {
    const abs = path.resolve(expandPath(input));
    const key = discover.pathKey(abs);
    const inScan = discovered.skills.find((s) => discover.pathKey(s.path) === key || discover.pathKey(s.skillFile) === key);
    if (inScan) return { kind: 'native', skill: inScan };
    const byPath = discover.inspectPathSkill(abs);
    if (!byPath) throw new Error(`Not a skill path (expected a folder with SKILL.md or a skill .md file): ${input}`);
    return { kind: 'native', skill: byPath };
  }
  const forceNative = flagOn(args, '--native');
  const forceVault = flagOn(args, '--vault');
  const vaultId = forceNative ? null : findVaultId(root, input);
  if (forceVault) {
    if (!vaultId) throw new Error(`Skill not in vault: ${input}`);
    return { kind: 'vault', id: vaultId };
  }
  if (vaultId) return { kind: 'vault', id: vaultId };
  const nativeMatches = filterNativeSkills(discovered.skills, args, { includeDisabled: true })
    .filter((s) => s.id.toLowerCase() === String(input).toLowerCase());
  if (nativeMatches.length === 1) return { kind: 'native', skill: nativeMatches[0] };
  if (nativeMatches.length > 1) throw ambiguousError(input, nativeMatches);
  throw new Error(`Skill not found: ${input}. Run 'skills list' or 'skills roots' to see discovered skills and roots.`);
}

function auditNativeSkill(skill) {
  if (skill.type === 'flat') return auditSkill(skill.skillFile);
  return auditSkill(skill.path, { skillFile: skill.disabled ? skill.skillFile : undefined });
}

function printScanReport(report, dryRun) {
  out(`${dryRun ? 'Preview' : 'Done'}: scanned ${report.candidates} candidate(s)`);
  if (report.adopted.length) {
    out(`  ${dryRun ? 'would adopt' : 'adopted'}: ${report.adopted.length}`);
    for (const a of report.adopted) out(`    + ${a.id} <- ${a.source}`);
  }
  if (report.quarantined.length) {
    out(`  ${dryRun ? 'would quarantine' : 'quarantined'}: ${report.quarantined.length}`);
    for (const q of report.quarantined) out(`    ! ${q.id} (${q.reason}) <- ${q.source || q.origin && q.origin.path}`);
  }
  if (report.kept.length) out(`  kept native: ${report.kept.join(', ')}`);
  if (report.conflicts.length) {
    out(`  conflicts: ${report.conflicts.length}`);
    for (const c of report.conflicts) out(`    ! ${c.id}: ${c.reason}`);
  }
  if (report.skipped.length) {
    out(`  skipped: ${report.skipped.length}`);
    for (const s of report.skipped) out(`    - ${s.id || '?'}: ${s.reason}`);
  }
  for (const w of report.warnings || []) out(`  warning: ${w}`);
}

function collectKeep(args) {
  const values = flagList(args, '--keep');
  return values.filter((v) => !discover.isInside(getVaultRoot(), v));
}

function refreshRuntimeIfFromPackage() {
  if (isInstalledRuntime()) return { skipped: true, reason: 'running from installed runtime' };
  const source = getSourceRoot();
  if (!exists(path.join(source, 'bin', 'quorum-skills.js'))) return { skipped: true, reason: 'no packaged runtime source' };
  try {
    return installRuntime({ sourceRoot: source, yes: true });
  } catch (err) {
    warn(`runtime refresh skipped: ${err.message}`);
    return { skipped: true, reason: err.message };
  }
}

function cliCommandFor(entry) {
  const file = entry.shim || entry.file;
  if (entry.shim) return entry.shim;
  switch (entry.kind) {
    case 'node': return `node "${file}"`;
    case 'python': return `python "${file}"`;
    case 'shell': return `bash "${file}"`;
    case 'powershell': return `powershell -ExecutionPolicy Bypass -File "${file}"`;
    default: return `"${file}"`;
  }
}

function enrichSkillsWithCli(root, skills) {
  const state = loadState(root);
  const byPath = new Map();
  for (const rec of Object.values((state && state.nativeSources) || {})) {
    if (rec && rec.path && Array.isArray(rec.cli) && rec.cli.length) byPath.set(discover.pathKey(rec.path), rec.cli);
  }
  for (const s of skills || []) {
    const recorded = byPath.get(discover.pathKey(s.path));
    if (recorded) {
      s.cliEntries = recorded.map((e) => ({ name: e.name, kind: e.kind, shim: e.shim, target: e.target, command: e.shim || e.target }));
      continue;
    }
    const dir = s.dir || (s.type === 'dir' ? s.path : null);
    if (dir) {
      try { s.cliEntries = cliBundle.detectCliEntries(dir).map((e) => ({ ...e, command: cliCommandFor(e) })); } catch (_) { s.cliEntries = []; }
    }
  }
  return skills;
}

function printVerification(verification, cliEntries) {
  if (verification) out(cliBundle.formatVerification(verification));
  for (const c of cliEntries || []) out(`  CLI installed: ${c.name} -> ${c.shim || c.target}`);
}

function forgetSkillCli(root, id) {
  cliBundle.removeCliShims(id);
  const state = loadState(root);
  if (state.nativeSources && state.nativeSources[id] && (state.nativeSources[id].cli || state.nativeSources[id].verification)) {
    delete state.nativeSources[id].cli;
    delete state.nativeSources[id].verification;
    saveState(root, state);
  }
}

function collectRoutingTargets(root, args, scan) {
  enrichSkillsWithCli(root, scan.skills);
  const discovered = discoveryOptions(args);
  const targets = routing.routingTargets(scan, { home: getHome(), projectDir: discovered.projectDir || process.cwd() });
  const state = loadState(root);
  const genericOpt = state && state.hosts && state.hosts.generic && state.hosts.generic.options;
  const instructionsFlag = flagValue(args, '--instructions-file', null);
  const genericFile = instructionsFlag ? expandPath(instructionsFlag) : (genericOpt && genericOpt.instructionsFile) || null;
  if (genericFile && !targets.some((t) => discover.pathKey(t.file) === discover.pathKey(genericFile))) {
    targets.push({
      host: 'generic', scope: 'global', file: genericFile,
      skills: scan.skills.filter((s) => s.scope === 'global' && !s.reserved)
    });
  }
  return targets;
}

function printRoutingPreview(targets, applied) {
  for (const target of targets || []) {
    const preview = routing.previewRoutingFile(target.file, target.skills, { shadowedGlobalIds: target.shadowedGlobalIds });
    out(`  routing [${target.host}/${target.scope}] ${target.file} — ${preview.changed ? (applied ? 'would update' : 'would update') : 'up to date'}`);
    if (preview.changed) {
      for (const line of routing.diffLines(preview.before, preview.after).slice(0, 12)) out(`    ${line}`);
    }
  }
}

function printRoutingResults(results) {
  for (const r of results || []) {
    out(`  routing [${r.host}/${r.scope}] ${r.file} — ${r.changed ? 'updated' : 'up to date'}`);
  }
}

// Caller must already hold the vault lock (or accept unlocked application).
function applyRoutingTargets(root, args, scan) {
  return collectRoutingTargets(root, args, scan).map((t) => ({
    host: t.host,
    scope: t.scope,
    ...routing.applyRoutingFile(root, t.file, t.skills, { shadowedGlobalIds: t.shadowedGlobalIds })
  }));
}

function refreshRoutingLocked(root, args) {
  return applyRoutingTargets(root, args, discover.scanSkills(discoveryOptions(args)));
}

function printScanInfo(scan) {
  if (!scan) return;
  if (scan.skipped) {
    out('  WARNING: SkillSpector scan skipped (--skip-scan) — installing without the mandatory security gate.');
    return;
  }
  const verdict = scan.recommendation || scan.tier;
  out(`  skillspector: ${scan.tier}${scan.recommendation ? ` (${scan.recommendation})` : ''}${scan.score !== null && scan.score !== undefined ? ` score=${scan.score}` : ''}`);
  for (const f of (scan.findings || []).slice(0, 5)) {
    out(`    [${f.severity}] ${f.file || '?'}${f.line ? `:${f.line}` : ''} ${f.category || ''} — ${f.message}`.trim());
  }
  if (scan.missing) out(`  ${skillspector.GUIDANCE}`);
  if (scan.reportPath) out(`  report: ${scan.reportPath}`);
}

function refreshEnabledHosts(root) {
  const state = loadState(root);
  const results = [];
  if (state.hosts.opencode && state.hosts.opencode.enabled) {
    installOpenCodeBundle(root);
    results.push('opencode');
  }
  if (state.hosts.generic && state.hosts.generic.enabled) {
    installGenericBundle(root, { ...(state.hosts.generic.options || {}), vaultMode: isVaultMode(root) });
    results.push('generic');
  }
  return results;
}

function resolveSetupModes(root, args) {
  const native = flagOn(args, '--native');
  const vault = flagOn(args, '--vault');
  if (native && vault) throw new Error('Use either --native or --vault, not both.');
  if (native) {
    const manifest = loadManifest(root);
    if (Object.keys(manifest.entries || {}).length) {
      throw new Error(`Vault contains ${Object.keys(manifest.entries).length} skill(s); run \`eject --yes\` before switching to native-first mode.`);
    }
    return { vault: false };
  }
  if (vault) return { vault: true };
  // No mode flag: fresh installs are native-first; existing vault opt-ins are preserved.
  return { vault: isVaultMode(root) };
}

function opencodeMechanism(vault) {
  if (vault) {
    return 'opt-in vault storage + manager skill (native discovery disabled for vaulted skills)';
  }
  return 'native-first: manager skill only; host skills stay in local/global roots and are managed in place; no always-on rules';
}

function hostPlan(root, agent, args, modes) {
  const vault = modes ? modes.vault : flagOn(args, '--vault');
  if (agent === 'opencode') {
    const p = opencodePaths();
    return {
      agent: 'opencode',
      vault,
      mechanism: opencodeMechanism(vault),
      verification: 'unverified',
      files: [p.managerSkillFile, p.quorumUpdateSkillFile]
    };
  }
  if (agent === 'generic') {
    const rawSkillDir = flagValue(args, '--skill-dir', null);
    const rawInstructionsFile = flagValue(args, '--instructions-file', null);
    const rawRuleFile = flagValue(args, '--rule-file', null);
    const skillDir = rawSkillDir ? expandPath(rawSkillDir) : null;
    const instructionsFile = rawInstructionsFile ? expandPath(rawInstructionsFile) : null;
    const ruleFile = rawRuleFile ? expandPath(rawRuleFile) : null;
    if (!skillDir && !instructionsFile && !ruleFile) {
      throw new Error('Generic host setup needs at least one of --skill-dir, --instructions-file, --rule-file');
    }
    const files = [];
    if (skillDir) files.push(path.join(skillDir, 'quorum-skill-manager', 'SKILL.md'), path.join(skillDir, 'quorum-update', 'SKILL.md'));
    if (instructionsFile) files.push(instructionsFile);
    if (ruleFile) files.push(ruleFile);
    return {
      agent: 'generic',
      vault,
      mechanism: vault
        ? 'explicit paths only (marked rule block / standalone rule file / manager skill dir) + opt-in vault'
        : 'explicit paths only (marked rule block / standalone rule file / manager skill dir); native-first',
      verification: 'unverified',
      files,
      options: { skillDir, instructionsFile, ruleFile }
    };
  }
  throw new Error(`Unknown agent '${agent}'. Supported: opencode, generic.`);
}

function installHostFor(root, agent, args, opts) {
  const o = opts || {};
  const vault = o.vault !== undefined ? o.vault : flagOn(args, '--vault');
  if (agent === 'opencode') {
    return installOpenCodeBundle(root);
  }
  if (agent === 'generic') {
    const skillDir = flagValue(args, '--skill-dir', undefined);
    const instructionsFile = flagValue(args, '--instructions-file', undefined);
    const ruleFile = flagValue(args, '--rule-file', undefined);
    return installGenericBundle(root, {
      skillDir: skillDir ? expandPath(skillDir) : undefined,
      instructionsFile: instructionsFile ? expandPath(instructionsFile) : undefined,
      ruleFile: ruleFile ? expandPath(ruleFile) : undefined,
      vaultMode: vault
    });
  }
  throw new Error(`Unknown agent '${agent}'. Supported: opencode, generic.`);
}

function removeTrashCopies(root, id) {
  const p = vaultPaths(root);
  if (!exists(p.trash)) return;
  try {
    for (const name of fs.readdirSync(p.trash)) {
      if (name.endsWith(`-${id}`)) removePath(path.join(p.trash, name));
    }
  } catch (_) { /* ignore */ }
}

// ---- commands --------------------------------------------------------------

function cmdSetup(root, args) {
  const agent = flagValue(args, '--agent', null);
  if (!agent) throw new Error('setup requires --agent opencode|generic');
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  const keep = collectKeep(args);
  const modes = resolveSetupModes(root, args);
  const plan = hostPlan(root, agent, args, modes);
  const roots = flagList(args, '--root');
  const discovery = discoveryOptions(args);
  const scan = discover.scanSkills(discovery);
  const destination = getVaultRoot();
  const mode = (args.flags['--dry-run'] || !yes) ? 'Preview' : 'Applied';
  out(`Quorum Skills setup — ${mode}`);
  out(`  vault: ${destination}`);
  out(`  agent: ${plan.agent}`);
  out(`  mode: ${plan.vault ? 'vault (opt-in)' : 'native-first (default)'}`);
  out(`  mechanism: ${plan.mechanism}`);
  out(`  verification: ${plan.verification} (live acceptance required before claiming verified)`);
  out(`  discovered: ${scan.skills.length} skill(s) across ${scan.roots.filter((r) => r.exists).length} existing root(s)`);
  out(`  host files:`);
  for (const f of plan.files) out(`    - ${f}`);
  if (keep.length) out(`  keep native: ${keep.join(', ')}`);
  let previewReport = null;
  if (plan.vault) {
    const vaultScan = scanCandidates({ roots: roots.length ? roots : undefined });
    previewReport = scanAndAdopt(root, { dryRun: true, keep, roots: roots.length ? roots : undefined }).report;
    printScanReport(previewReport, true);
    out(`  host skill candidates in scan: ${vaultScan.candidates.length}`);
  } else {
    out(`  native-first: ${scan.skills.length} discovered skill(s) stay in their roots (nothing moved)`);
  }
  printRoutingPreview(collectRoutingTargets(root, args, scan), false);
  if (!yes) {
    out('Preview only. Re-run with --yes to mutate the vault and install host files.');
    return 0;
  }
  const result = withLock(root, () => {
    ensureVault(root);
    let report = null;
    if (plan.vault) {
      const manifest = loadManifest(root);
      const mergedKeep = [...new Set([...(manifest.keep || []), ...keep])].filter((id) => validateSkillId(id) === null);
      manifest.keep = mergedKeep;
      saveManifest(root, manifest);
      const adopted = scanAndAdopt(root, { dryRun: false, keep: mergedKeep, roots: roots.length ? roots : undefined });
      saveManifest(root, adopted.manifest);
      buildIndex(root);
      report = adopted.report;
    }
    const host = installHostFor(root, agent, args, { vault: plan.vault });
    const state = loadState(root);
    state.vaultMode = plan.vault;
    state.runtimeVersion = getRuntimeVersion();
    saveState(root, state);
    const routingResults = applyRoutingTargets(root, args, discover.scanSkills(discoveryOptions(args)));
    return { report, host, routingResults };
  });
  refreshRuntimeIfFromPackage();
  out('');
  if (result.report) {
    printScanReport(result.report, false);
  } else {
    out(`Native-first: ${scan.skills.length} discovered skill(s) left in their roots.`);
  }
  out(`Host bundle installed for ${agent}. Verification status: unverified.`);
  printRoutingResults(result.routingResults);
  if (plan.vault) {
    out('Vault storage enabled (no automatic routing rules). Vaulted skills are loaded by reading <vault>/skills/<id>/SKILL.md.');
    out('Use `search`, `list`, or `eject` to manage vaulted skills back to native discovery.');
  } else {
    out('Native-first: host/local/global discovery remains primary; no plugin or always-on rules were installed.');
  }
  return 0;
}

function cmdRoots(root, args) {
  const sub = args._[1] || 'list';
  if (sub === 'list') {
    const scan = discover.scanSkills(discoveryOptions(args));
    const roots = discover.summarizeRoots(scan);
    if (args.flags['--json']) {
      out(JSON.stringify({ vaultRoot: root, roots }, null, 2));
      return 0;
    }
    out(`Skill roots (${roots.length}):`);
    for (const r of roots) {
      const status = r.exists ? `${r.skills} skill(s)` : 'missing';
      out(`  [${r.scope}/${r.host}] ${r.path} — ${status}${r.custom ? ' (custom)' : ''}`);
    }
    return 0;
  }
  if (sub !== 'add' && sub !== 'remove') {
    throw new Error(`Unknown roots action '${sub}'. Use: list, add <dir>, remove <dir>.`);
  }
  const raw = args._[2];
  if (!raw) throw new Error(`roots ${sub} requires a directory`);
  const abs = expandPath(raw);
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  const state = loadState(root);
  const custom = Array.isArray(state.customRoots) ? state.customRoots : [];
  if (sub === 'add') {
    let stat;
    try { stat = fs.statSync(abs); } catch (_) { stat = null; }
    if (!stat || !stat.isDirectory()) throw new Error(`Custom skill root does not exist or is not a directory: ${abs}`);
    const key = discover.pathKey(abs);
    if (custom.some((r) => r && r.path && discover.pathKey(expandPath(r.path)) === key)) {
      out(`Custom skill root already registered: ${abs}`);
      return 0;
    }
    const entry = {
      path: abs,
      host: flagValue(args, '--host', 'custom') || 'custom',
      label: flagValue(args, '--label', path.basename(abs)) || path.basename(abs),
      scope: 'custom'
    };
    out(`Add custom skill root: ${abs} [${entry.host}]`);
    if (!yes) {
      out('Preview only. Re-run with --yes to register this root.');
      return 0;
    }
    withLock(root, () => {
      const fresh = loadState(root);
      const list = Array.isArray(fresh.customRoots) ? fresh.customRoots : [];
      list.push(entry);
      fresh.customRoots = list;
      saveState(root, fresh);
    });
    out(`Registered custom skill root: ${abs}`);
    return 0;
  }
  const key = discover.pathKey(abs);
  const matches = custom.filter((r) => r && r.path && discover.pathKey(expandPath(r.path)) === key);
  if (!matches.length) throw new Error(`Custom skill root is not registered: ${abs}`);
  out(`Remove custom skill root: ${abs}`);
  if (!yes) {
    out('Preview only. Re-run with --yes to unregister this root. Skills on disk are not touched.');
    return 0;
  }
  withLock(root, () => {
    const fresh = loadState(root);
    const list = Array.isArray(fresh.customRoots) ? fresh.customRoots : [];
    fresh.customRoots = list.filter((r) => !(r && r.path && discover.pathKey(expandPath(r.path)) === key));
    saveState(root, fresh);
  });
  out(`Unregistered custom skill root: ${abs}. Skills on disk were not touched.`);
  return 0;
}

function cmdSyncNative(root, args) {
  if (flagValue(args, '--accept-incoming', null)) throw new Error('--accept-incoming requires vault mode (opt in with `setup --agent opencode --vault --yes`).');
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  const fixDesc = Boolean(args.flags['--fix-descriptions'] || args.flags['--fix']);
  const projectOnly = Boolean(flagValue(args, '--project', null));
  const scan = discover.scanSkills(discoveryOptions(args));
  let targets = collectRoutingTargets(root, args, scan);
  if (projectOnly) targets = targets.filter((t) => t.scope === 'project');
  const descPlan = fixDesc ? descriptions.planDescriptionFixes(scan.skills) : [];
  const descChanges = descPlan.filter((p) => p.changed);
  out(`Quorum Skills sync — ${yes ? 'Applied' : 'Preview'} (native-first routing)`);
  if (fixDesc) {
    for (const p of descChanges) out(`  description fix: ${p.id} (${p.style}) ${p.file}`);
    if (!descChanges.length) out('  descriptions: no fixes needed');
  }
  printRoutingPreview(targets, false);
  if (!yes) {
    out('Preview only. Re-run with --yes to write routing blocks' + (fixDesc ? ' and apply description fixes (backups are taken).' : '.'));
    return 0;
  }
  const result = withLock(root, () => {
    ensureVault(root);
    if (fixDesc) descriptions.applyDescriptionFixes(descPlan, path.join(root, 'backups', 'description-fixes'));
    let freshTargets = collectRoutingTargets(root, args, discover.scanSkills(discoveryOptions(args)));
    if (projectOnly) freshTargets = freshTargets.filter((t) => t.scope === 'project');
    const applied = freshTargets.map((t) => ({
      host: t.host, scope: t.scope,
      ...routing.applyRoutingFile(root, t.file, t.skills, { shadowedGlobalIds: t.shadowedGlobalIds })
    }));
    return { applied, fixed: descChanges.length };
  });
  refreshRuntimeIfFromPackage();
  if (fixDesc) out(`Descriptions fixed: ${result.fixed}`);
  printRoutingResults(result.applied);
  return 0;
}

function cmdSync(root, args) {
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  const acceptId = flagValue(args, '--accept-incoming', null);
  const roots = flagList(args, '--root');
  if (!isVaultMode(root)) {
    return cmdSyncNative(root, args);
  }
  if (acceptId) {
    const preview = acceptIncoming(root, acceptId, { dryRun: true });
    out(`Quorum Skills sync — accept incoming ${acceptId}`);
    out(`  from: ${preview.from}`);
    out(`  replaces existing vault entry: ${preview.replaces ? 'yes' : 'no'}`);
    out(`  origin: ${preview.origin && preview.origin.path ? preview.origin.path : '(recorded quarantine origin)'}`);
    if (!yes) {
      out('Preview only. Re-run with --yes to replace the vault copy (a backup is taken first).');
      return 0;
    }
    withLock(root, () => {
      ensureVault(root);
      acceptIncoming(root, acceptId, { dryRun: false });
      buildIndex(root);
      refreshEnabledHosts(root);
    });
    refreshRuntimeIfFromPackage();
    out(`Accepted incoming copy for ${acceptId}.`);
    return 0;
  }
  const preview = scanAndAdopt(root, { dryRun: true, roots: roots.length ? roots : undefined }).report;
  out(`Quorum Skills sync — ${yes ? 'Applied' : 'Preview'}`);
  printScanReport(preview, true);
  printRoutingPreview(collectRoutingTargets(root, args, discover.scanSkills(discoveryOptions(args))), false);
  if (!yes) {
    out('Preview only. Re-run with --yes to adopt new entries, rebuild the catalog, and refresh host files.');
    return 0;
  }
  const result = withLock(root, () => {
    ensureVault(root);
    const adopted = scanAndAdopt(root, { dryRun: false, keep: loadManifest(root).keep || [], roots: roots.length ? roots : undefined });
    buildIndex(root);
    const hosts = refreshEnabledHosts(root);
    let routingResults = [];
    let fixed = 0;
    if (args.flags['--fix-descriptions'] || args.flags['--fix']) {
      const plan = descriptions.planDescriptionFixes(discover.scanSkills(discoveryOptions(args)).skills);
      fixed = descriptions.applyDescriptionFixes(plan, path.join(root, 'backups', 'description-fixes')).length;
    }
    routingResults = applyRoutingTargets(root, args, discover.scanSkills(discoveryOptions(args)));
    return { report: adopted.report, hosts, routingResults, fixed };
  });
  refreshRuntimeIfFromPackage();
  out('');
  printScanReport(result.report, false);
  out(`Catalog rebuilt. Refreshed host bundles: ${result.hosts.length ? result.hosts.join(', ') : 'none enabled'}.`);
  if (result.fixed) out(`Descriptions fixed: ${result.fixed}`);
  printRoutingResults(result.routingResults);
  return 0;
}

function cmdHost(root, args) {
  const sub = args._[1];
  const rawTarget = args._[2] || flagValue(args, '--agent', null);
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  if (!sub || sub === 'status') {
    const want = rawTarget || null;
    if (want && !['opencode', 'generic'].includes(want)) throw new Error(`Unknown host '${want}'.`);
    const statuses = hostStatus(root, want);
    if (args.flags['--json']) {
      out(JSON.stringify(statuses, null, 2));
      return 0;
    }
    for (const s of statuses) {
      const mechanism = s.id === 'opencode'
        ? opencodeMechanism(isVaultMode(root))
        : 'explicit paths only (manual verification)';
      out(`${s.id}: ${s.installed ? (s.enabled ? 'enabled' : 'disabled') : 'not installed'}`);
      out(`  mechanism: ${mechanism}`);
      out(`  verification: ${s.verification || 'unverified'}`);
      if (s.id === 'generic' && s.options) {
        out(`  skill dir: ${s.options.skillDir || '(none)'}`);
        out(`  instructions file: ${s.options.instructionsFile || '(none)'}`);
        out(`  rule file: ${s.options.ruleFile || '(none)'}`);
      }
      if (s.files) {
        for (const key of Object.keys(s.files)) {
          const f = s.files[key];
          if (!f) continue;
          if (f.path) out(`  ${key}: ${f.state || (f.blockHash ? 'managed block' : 'present')} — ${f.path}${f.owned === false ? ' (unowned)' : ''}`);
        }
      }
    }
    return 0;
  }
  if (!['install', 'enable', 'disable', 'remove'].includes(sub)) {
    throw new Error(`Unknown host action '${sub}'. Use: install, enable, disable, remove, status.`);
  }
  if (!rawTarget) throw new Error(`host ${sub} requires an agent: opencode|generic`);
  const target = rawTarget;
  if (!['opencode', 'generic'].includes(target)) {
    throw new Error(`Unknown host '${target}'. Supported: opencode, generic.`);
  }
  if (sub === 'install') {
    const vault = isVaultMode(root);
    const plan = {
      agent: target,
      vault,
      mechanism: target === 'opencode' ? opencodeMechanism(vault) : 'explicit paths only (manual verification)',
      verification: 'unverified',
      files: target === 'opencode'
        ? [opencodePaths().managerSkillFile]
        : hostPlan(root, target, args, { vault }).files
    };
    out(`Host install ${target} — ${yes ? 'Applied' : 'Preview'}`);
    out(`  mechanism: ${plan.mechanism}`);
    out(`  verification: ${plan.verification}`);
    for (const f of plan.files) out(`  file: ${f}`);
    if (!yes) {
      out('Preview only. Re-run with --yes to write owned host files.');
      return 0;
    }
    withLock(root, () => {
      ensureVault(root);
      installHostFor(root, target, args, { vault });
    });
    out(`Installed ${target} host bundle.`);
    return 0;
  }
  if (sub === 'enable' || sub === 'disable') {
    if (!yes) {
      out(`Would ${sub} host bundle: ${target}. Re-run with --yes.`);
      return 0;
    }
    withLock(root, () => {
      if (target === 'opencode') {
        if (sub === 'enable') enableOpenCodeBundle(root);
        else disableOpenCodeBundle(root);
      } else if (sub === 'enable') enableGenericBundle(root);
      else disableGenericBundle(root);
    });
    out(`${sub === 'enable' ? 'Enabled' : 'Disabled'} host bundle: ${target}.`);
    return 0;
  }
  if (sub === 'remove') {
    if (!yes) {
      out(`Would remove owned host files for: ${target}. Re-run with --yes.`);
      return 0;
    }
    const result = withLock(root, () => (target === 'opencode' ? removeOpenCodeBundle(root) : removeGenericBundle(root)));
    out(`Removed owned host files for ${target}: ${result.removed.length}`);
    for (const r of result.removed) out(`  - ${r}`);
    for (const s of result.skipped) out(`  skipped ${s.path}: ${s.reason}`);
    return 0;
  }
  return 0;
}

function cmdList(root, args) {
  const opts = discoveryOptions(args);
  const inv = listInventory(root, opts);
  const mode = args.flags['--vault'] ? 'vault' : args.flags['--native'] ? 'native' : 'all';
  const includeDisabled = Boolean(args.flags['--disabled'] || args.flags['--all']);
  const nativeAll = filterNativeSkills(inv.native || [], args, { includeDisabled: true });
  const nativeDiscovered = nativeAll.filter((s) => !s.disabled);
  const nativeDisabled = nativeAll.filter((s) => s.disabled);
  const nativeVisible = includeDisabled ? [...nativeDiscovered, ...nativeDisabled] : nativeDiscovered;
  const rows = inv.vault.map((e) => ({
    id: e.id,
    enabled: e.enabled,
    description: e.description,
    path: e.path,
    hash: e.hash,
    size: e.size,
    files: undefined,
    source: e.source ? e.source.type : 'unknown',
    tokenEstimateRough: Math.ceil(((e.description || '').length) / 4)
  }));
  const roots = inv.roots.filter((r) => {
    const filters = pathFilters(args);
    if (filters.scope && String(r.scope).toLowerCase() !== String(filters.scope).toLowerCase()) return false;
    if (filters.host && String(r.host).toLowerCase() !== String(filters.host).toLowerCase()) return false;
    return true;
  });
  const payload = {
    vaultRoot: getVaultRoot(),
    vaultMode: isVaultMode(root),
    projectDir: opts.projectDir || null,
    roots,
    vault: mode === 'native' ? [] : rows,
    native: mode === 'vault' ? [] : nativeVisible,
    nativeDiscovered: mode === 'vault' ? [] : nativeDiscovered,
    nativeDisabled: mode === 'vault' ? [] : nativeDisabled,
    nativeKeep: mode === 'vault' ? [] : inv.nativeKeep,
    quarantined: mode === 'native' ? [] : inv.quarantined,
    duplicates: inv.duplicates,
    skipped: inv.skipped
  };
  if (args.flags['--json']) {
    out(JSON.stringify(payload, null, 2));
    return 0;
  }
  out(`Vault: ${payload.vaultRoot} (${payload.vaultMode ? 'vault mode' : 'native-first'})`);
  out(`Skill roots: ${payload.roots.length} discovered, ${payload.roots.filter((r) => r.exists).length} exist`);
  for (const r of payload.roots) {
    out(`  [${r.scope}/${r.host}] ${r.path} — ${r.exists ? `${r.skills} skill(s)` : 'missing'}${r.custom ? ' (custom)' : ''}`);
  }
  if (mode !== 'native') {
    out(`Vaulted skills: ${rows.length}`);
    for (const r of rows) {
      out(`  ${r.enabled ? '[on ]' : '[off]'} ${r.id} — ${r.source} — ~${r.tokenEstimateRough} desc tokens — ${r.description ? r.description.slice(0, 100) : '(no description)'}`);
    }
  }
  if (mode !== 'vault') {
    const scopeCounts = { global: 0, project: 0, custom: 0 };
    for (const s of nativeAll) {
      if (scopeCounts[s.scope] !== undefined) scopeCounts[s.scope] += 1;
    }
    out(`Native discovered skills: ${nativeDiscovered.length} (global ${scopeCounts.global}, project ${scopeCounts.project}, custom ${scopeCounts.custom})`);
    for (const n of nativeDiscovered) {
      out(`  [${n.scope}/${n.host}] ${n.id}${n.reserved ? ' (reserved)' : ''}${n.duplicate ? ' (duplicate)' : ''} — ${n.description ? n.description.slice(0, 100) : '(no description)'} — ${n.path}`);
    }
    if (includeDisabled && nativeDisabled.length) {
      out(`Native disabled skills: ${nativeDisabled.length}`);
      for (const n of nativeDisabled) {
        out(`  [off] [${n.scope}/${n.host}] ${n.id} — ${n.description ? n.description.slice(0, 100) : '(no description)'} — ${n.path}`);
      }
    }
  }
  if (payload.duplicates.length) {
    out(`Duplicate skill ids: ${payload.duplicates.length}`);
    for (const d of payload.duplicates) out(`  ! ${d.id}: ${d.paths.join(' | ')}`);
  }
  if (payload.skipped.length) {
    out(`Skipped entries: ${payload.skipped.length}`);
    for (const s of payload.skipped) out(`  - ${s.id || '?'}: ${s.reason} (${s.source})`);
  }
  if (payload.quarantined.length) {
    out(`Quarantined copies: ${payload.quarantined.length}`);
    for (const q of payload.quarantined) out(`  ! ${q.id}: ${q.reason} (${q.path})`);
  }
  return 0;
}

function cmdInspect(root, args) {
  if (!args._[1]) throw new Error('inspect requires a skill id or path');
  const scan = discover.scanSkills(discoveryOptions(args));
  const target = resolveSkill(root, args, scan);
  let payload;
  if (target.kind === 'vault') {
    const id = target.id;
    const info = inspectEntry(root, id);
    if (!info) throw new Error(`Skill not in vault: ${id}`);
    const e = info.entry;
    const audit = auditSkill(info.path);
    payload = {
      kind: 'vault',
      id,
      name: e.name,
      description: e.description,
      headings: e.headings || [],
      enabled: info.enabled,
      state: info.enabled ? 'enabled' : 'disabled',
      path: info.path,
      skillFile: info.skillFile,
      origin: e.origin || null,
      source: e.source || null,
      hash: e.hash,
      size: e.size,
      files: info.files,
      quarantined: info.quarantined.length,
      audit
    };
  } else {
    const s = target.skill;
    const state = loadState(root);
    const tracked = state.nativeSources && state.nativeSources[s.id] ? state.nativeSources[s.id] : null;
    const audit = auditNativeSkill(s);
    payload = {
      kind: 'native',
      id: s.id,
      name: s.name,
      description: s.description,
      headings: s.headings || [],
      enabled: !s.disabled,
      state: s.disabled ? 'disabled' : 'enabled',
      disabled: s.disabled,
      scope: s.scope,
      host: s.host,
      root: s.root,
      rootLabel: s.rootLabel,
      path: s.path,
      skillFile: s.skillFile,
      dir: s.dir,
      type: s.type,
      symlink: s.symlink,
      reserved: s.reserved,
      duplicate: Boolean(s.duplicate),
      health: s.health,
      trackedSource: tracked ? { source: tracked.source, installedAt: tracked.installedAt, path: tracked.path } : null,
      source: tracked ? tracked.source : null,
      files: discover.inspectNative(s).files,
      audit
    };
  }
  if (args.flags['--json']) {
    out(JSON.stringify(payload, null, 2));
    return 0;
  }
  out(`Skill: ${payload.id} (${payload.kind})`);
  out(`  name: ${payload.name || payload.id}`);
  out(`  description: ${payload.description || '(none)'}`);
  out(`  enabled: ${payload.enabled ? 'yes' : 'no'}`);
  if (payload.kind === 'native') {
    out(`  scope: ${payload.scope} / host: ${payload.host}`);
    out(`  root: ${payload.root}`);
    out(`  type: ${payload.type}${payload.symlink ? ' (symlink)' : ''}`);
    if (payload.reserved) out('  reserved: yes (Quorum-owned entry; not mutable by the manager)');
    if (payload.duplicate) out('  duplicate: yes (same id exists in another root)');
    const errs = payload.health.errors || [];
    const warns = payload.health.warnings || [];
    out(`  health: ${payload.health.ok ? 'ok' : 'invalid'}${errs.length ? ` — ${errs.map((e) => e.message).join('; ')}` : ''}${warns.length ? ` (${warns.map((w) => w.message).join('; ')})` : ''}`);
  }
  out(`  path: ${payload.skillFile}`);
  if (payload.kind === 'vault') {
    out(`  hash: ${payload.hash || '(none)'}`);
    out(`  origin: ${payload.origin && payload.origin.path ? `${payload.origin.path} (${payload.origin.type || 'dir'})` : '(none recorded)'}`);
    out(`  source: ${payload.source && payload.source.type ? payload.source.type : 'unknown'}${payload.source && payload.source.url ? ` ${payload.source.url}${payload.source.commit ? ` @ ${payload.source.commit}` : ''}` : ''}`);
  } else if (payload.source) {
    out(`  source: ${payload.source.type || 'unknown'}${payload.source.url ? ` ${payload.source.url}${payload.source.commit ? ` @ ${payload.source.commit}` : ''}` : payload.source.path ? ` ${payload.source.path}` : ''}`);
  }
  out(`  files: ${payload.files.length}`);
  for (const f of payload.files) {
    out(`    - ${f.type === 'dir' ? 'dir' : f.type === 'symlink' ? `link -> ${f.target}` : `${f.size} B`} ${f.path}`);
  }
  out(`  audit: ${payload.audit.findings.length ? `${payload.audit.summary.high} high, ${payload.audit.summary.medium} medium, ${payload.audit.summary.low} low (heuristic, not proof)` : 'no findings (heuristic, not proof)'}`);
  return 0;
}

const HOST_ALIASES = { claude: 'claude-code-compat', 'claude-code': 'claude-code-compat', gemini: 'gemini-cli', copilot: 'github-copilot', roo: 'roo-code', agents: 'agents-compat' };

function normalizeHostArg(host) {
  const v = String(host || 'opencode').toLowerCase();
  return HOST_ALIASES[v] || v;
}

function hostSkillRoot(host, scope, projectDir) {
  const roots = scope === 'project' ? projectSkillRoots(projectDir) : globalSkillRoots(getHome());
  const found = roots.find((r) => r.host === host);
  if (!found) throw new Error(`Unknown host '${host}'. Known hosts: ${roots.map((r) => r.host).join(', ')}`);
  return found.path;
}

function inferScopeForDir(dir, projectDir) {
  const abs = path.resolve(dir);
  if (discover.isInside(path.resolve(projectDir), abs)) return 'project';
  for (const r of globalSkillRoots(getHome())) {
    if (discover.isInside(r.path, abs)) return 'global';
  }
  return 'custom';
}

function routingFileFor(host, scope, projectDir) {
  if (scope !== 'global' && scope !== 'project') return null;
  const covered = routing.adapterCoveringHost(host);
  if (!covered) return null;
  if (scope === 'project') return covered.adapter.project(projectDir);
  return covered.adapter.global ? covered.adapter.global(getHome()) : null;
}

function cmdAdd(root, args) {
  const source = args._[1];
  if (!source) throw new Error('add requires a local path or git URL');
  const ref = flagValue(args, '--ref', null);
  const subPath = flagValue(args, '--path', null);
  const skill = flagValue(args, '--skill', null) || flagValue(args, '-s', null);
  if (flagOn(args, '--list')) {
    let listed = listSourceSkills(source, { skill, ref, path: flagValue(args, '--path', null) });
    if (skill && skill.includes('*')) {
      const re = new RegExp(`^${skill.split('*').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`, 'i');
      listed = listed.filter((s) => re.test(s.id));
    }
    out(`Skills in ${source}:`);
    if (!listed.length) out('  (none found)');
    for (const s of listed) out(`  ${s.id}${s.name && s.name !== s.id ? ` (${s.name})` : ''}${s.description ? ` — ${s.description}` : ''}`);
    out('Install one with: quorum skills add <source>@<skill> (add --scope global|project to choose where)');
    return 0;
  }
  const id = flagValue(args, '--id', null);
  const keep = flagOn(args, '--keep');
  const keepDir = flagValue(args, '--keep-dir', null);
  const toDir = flagValue(args, '--to', null);
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  if (flagOn(args, '--skip-scan') && !args.flags['--yes']) {
    throw new Error('--skip-scan requires --yes (explicit confirmation that you are bypassing the SkillSpector gate)');
  }
  const scopeArg = flagValue(args, '--scope', null) || (args.flags['--global'] || args.flags['-g'] ? 'global' : null);
  if (scopeArg && !['global', 'project'].includes(scopeArg)) throw new Error(`Unknown --scope '${scopeArg}'. Use global or project.`);
  const hostArg = normalizeHostArg(flagValue(args, '--host', null) || flagValue(args, '--agent', null) || flagValue(args, '-a', null) || 'opencode');
  const projectDir = flagValue(args, '--project', null) ? expandPath(flagValue(args, '--project', null)) : process.cwd();
  const explicitVault = flagOn(args, '--vault');
  let toDirResolved = toDir ? expandPath(toDir) : null;
  let scopeResolved = null;
  if (!explicitVault) {
    if (scopeArg) {
      scopeResolved = scopeArg;
      if (!toDirResolved) toDirResolved = hostSkillRoot(hostArg, scopeArg, projectDir);
    } else if (toDirResolved) {
      scopeResolved = inferScopeForDir(toDirResolved, projectDir);
    } else if (keep) {
      scopeResolved = 'global';
    }
  }
  const result = addSkill(root, source, {
    ref,
    path: subPath,
    skill,
    id,
    keep,
    keepDir: keepDir ? expandPath(keepDir) : null,
    toDir: toDirResolved,
    yes,
    dryRun: args.flags['--dry-run'],
    skipScan: flagOn(args, '--skip-scan'),
    baseline: flagValue(args, '--baseline', null) ? expandPath(flagValue(args, '--baseline', null)) : null
  });
  const p = result.preview;
  out(`Add skill: ${p.id} — ${yes ? 'Applied' : 'Preview'}`);
  out(`  source: ${p.source.type}${p.source.url ? ` ${p.source.url}` : p.source.path ? ` ${p.source.path}` : ''}${p.source.ref ? ` ref=${p.source.ref}` : ''}${p.source.commit ? ` commit=${p.source.commit}` : ''}`);
  out(`  name: ${p.meta.name || p.id}`);
  out(`  description: ${p.meta.description || '(none)'}`);
  out(`  destination: ${p.destination}${p.keep ? ' (native install in place; not vaulted)' : ''}`);
  const isVault = !toDirResolved && !keep;
  out(`  scope: ${isVault ? 'vault' : scopeResolved || 'custom'}`);
  out(`  destination root: ${path.dirname(p.destination)}`);
  if (isVault) {
    out('  discoverability: vault — NOT host-discoverable until ejected to a native root');
    out('  instructions: (none — vaulted skills receive no routing block)');
  } else {
    const routingFile = routingFileFor(hostArg, scopeResolved, projectDir);
    out('  discoverability: native — discoverable now');
    out(`  instructions: ${routingFile || `routing: unsupported for host '${hostArg}'`} (routing refreshed on install)`);
  }
  printScanInfo(p.scan);
  for (const e of p.cliEntries || []) out(`  CLI detected: ${e.name} (${e.kind}) — shim will be installed on apply`);
  out(`  audit (heuristic, not proof): ${p.audit.findings.length ? `${p.audit.summary.high} high, ${p.audit.summary.medium} medium, ${p.audit.summary.low} low` : 'no findings'}`);
  for (const f of p.audit.findings) {
    out(`    [${f.severity}] ${f.file}:${f.line} ${f.category} — ${f.message}`);
  }
  if (!yes || args.flags['--dry-run']) {
    out('Preview only. Re-run with --yes to install after reviewing audit findings.');
    return 0;
  }
  printVerification(result.verification, result.cliEntries);
  if (result.kept) out(`Installed natively at: ${result.kept}`);
  else out(`Added to vault. Backup snapshot: ${result.snapshot}`);
  if (result.kept) {
    const routingFile = routingFileFor(hostArg, scopeResolved, projectDir);
    if (routingFile) {
      const targets = collectRoutingTargets(root, args, discover.scanSkills(discoveryOptions(args)))
        .filter((t) => discover.pathKey(t.file) === discover.pathKey(routingFile));
      if (targets.length) {
        const applied = withLock(root, () => targets.map((t) => ({
          host: t.host, scope: t.scope,
          ...routing.applyRoutingFile(root, t.file, t.skills, { shadowedGlobalIds: t.shadowedGlobalIds })
        })));
        printRoutingResults(applied);
      }
    } else {
      out(`  routing: unsupported for host '${hostArg}' at ${scopeResolved || 'custom'} scope`);
    }
  }
  return 0;
}

function cmdUpdate(root, args) {
  const wantId = args._[1] || null;
  const checkOnly = Boolean(args.flags['--check']);
  const yes = Boolean(args.flags['--yes']) && !checkOnly && !args.flags['--dry-run'];
  const manifest = loadManifest(root);
  const state = loadState(root);
  const nativeSources = state.nativeSources || {};
  let jobs;
  if (wantId) {
    if (manifest.entries[wantId]) jobs = [{ id: wantId, kind: 'vault' }];
    else if (nativeSources[wantId]) jobs = [{ id: wantId, kind: 'native' }];
    else throw new Error(`Skill not tracked for updates: ${wantId} (not in vault and not installed with --to)`);
  } else {
    const vaultIds = Object.values(manifest.entries).filter((e) => e.source && e.source.type === 'git').map((e) => e.id);
    const nativeIds = Object.entries(nativeSources)
      .filter(([id, rec]) => rec && rec.source && rec.source.type === 'git' && !manifest.entries[id])
      .map(([id]) => id);
    const all = [...new Set([...vaultIds, ...nativeIds])].sort();
    jobs = all.map((id) => ({ id, kind: manifest.entries[id] ? 'vault' : 'native' }));
    if (!jobs.length) {
      out('No git-sourced skills to update.');
      return 0;
    }
  }
  let changed = 0;
  let appliedUpdates = 0;
  for (const job of jobs) {
    const { id, kind } = job;
    let result;
    try {
      result = kind === 'vault'
        ? updateSkill(root, id, { check: checkOnly, yes, id })
        : updateNativeSkill(root, id, { check: checkOnly, yes });
    } catch (err) {
      out(`${id}: error — ${err.message}`);
      continue;
    }
    if (result.status === 'pinned') {
      out(`${id}: pinned — ${result.message}`);
      continue;
    }
    out(`${id} [${kind}]: ${result.status} (${result.currentCommit || '?'} -> ${result.nextCommit || '?'})`);
    const lines = listChanged(result.diff || { added: [], changed: [], removed: [] });
    for (const l of lines) out(`  ${l}`);
    if (result.audit && result.audit.findings.length) {
      out(`  audit (heuristic, not proof): ${result.audit.summary.high} high, ${result.audit.summary.medium} medium, ${result.audit.summary.low} low`);
      for (const f of result.audit.findings) out(`    [${f.severity}] ${f.file}:${f.line} ${f.category} — ${f.message}`);
    }
    printScanInfo(result.scan);
    printVerification(result.verification, result.cliEntries);
    if (result.status === 'update-available') {
      changed += 1;
      if (!yes) out(`  preview only — re-run with --yes to apply update for ${id}`);
      else if (result.dryRun) out(`  not applied (${checkOnly ? '--check' : 'not confirmed'})`);
      else out(`  updated. ${kind === 'vault' ? 'Backup snapshot' : 'Backup'}: ${result.snapshot}`);
    } else if (result.status === 'updated') {
      appliedUpdates += 1;
      out(`  updated. ${kind === 'vault' ? 'Backup snapshot' : 'Backup'}: ${result.snapshot}`);
    } else if (result.status === 'up-to-date') {
      out('  up to date');
    }
  }
  if (changed && !yes) out('No changes applied. Re-run with --yes after reviewing.');
  if (appliedUpdates) {
    const routingResults = withLock(root, () => refreshRoutingLocked(root, args));
    printRoutingResults(routingResults);
  }
  return 0;
}

function cmdToggle(root, args, enabled) {
  if (!args._[1]) throw new Error(`${enabled ? 'enable' : 'disable'} requires a skill id or path`);
  const scan = discover.scanSkills(discoveryOptions(args));
  const target = resolveSkill(root, args, scan);
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  if (target.kind === 'vault') {
    const id = target.id;
    const manifest = loadManifest(root);
    const currently = !isDisabled(manifest, id);
    out(`${enabled ? 'Enable' : 'Disable'} skill: ${id} (currently ${currently ? 'enabled' : 'disabled'})`);
    if (!yes) {
      out(`Preview only. Re-run with --yes to ${enabled ? 'enable' : 'disable'} ${id}.`);
      return 0;
    }
    withLock(root, () => {
      setEnabled(root, id, enabled);
      buildIndex(root);
    });
    out(`${enabled ? 'Enabled' : 'Disabled'} ${id}. Catalog and search index updated.`);
    return 0;
  }
  const s = target.skill;
  const currently = !s.disabled;
  out(`${enabled ? 'Enable' : 'Disable'} native skill: ${s.id} [${s.scope}/${s.host}] (currently ${currently ? 'enabled' : 'disabled'})`);
  out(`  path: ${s.path}`);
  if (currently === enabled) {
    out(`Skill ${s.id} is already ${enabled ? 'enabled' : 'disabled'}.`);
    return 0;
  }
  if (!yes) {
    out(`Preview only. Re-run with --yes to ${enabled ? 'enable' : 'disable'} ${s.id}.`);
    return 0;
  }
  const res = withLock(root, () => {
    const r = enabled ? discover.enableNativeSkill(s) : discover.disableNativeSkill(s);
    return { r, routingResults: refreshRoutingLocked(root, args) };
  });
  out(`${enabled ? 'Enabled' : 'Disabled'} ${s.id}. ${res.r.from} -> ${res.r.to}`);
  printRoutingResults(res.routingResults);
  return 0;
}

function cmdRemove(root, args) {
  if (!args._[1]) throw new Error('remove requires a skill id or path');
  const purge = Boolean(args.flags['--purge']);
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  const confirmPurge = Boolean(args.flags['--confirm-purge']);
  const scan = discover.scanSkills(discoveryOptions(args));
  const target = resolveSkill(root, args, scan);
  if (purge && yes && !confirmPurge) {
    throw new Error('Permanent purge needs a second explicit confirmation: add --confirm-purge with --yes --purge');
  }
  if (target.kind === 'vault') {
    const id = target.id;
    out(`Remove skill: ${id}${purge ? ' (PERMANENT PURGE)' : ' (backup + move to trash)'}`);
    if (!yes) {
      out(`Preview only. Re-run with --yes to remove ${id}.`);
      if (purge) out('Purge is irreversible and additionally requires --confirm-purge.');
      return 0;
    }
    const result = withLock(root, () => {
      const r = removeSkill(root, id, { purge });
      buildIndex(root);
      return r;
    });
    forgetSkillCli(root, result.id);
  out(`Removed ${result.id}. Backup snapshot: ${result.snapshot}`);
    if (result.purge) out('Purged permanently (trash copies for this id removed).');
    else if (result.trash) out(`Moved to trash: ${result.trash}`);
    return 0;
  }
  const s = target.skill;
  out(`Remove native skill: ${s.id} [${s.scope}/${s.host}]${purge ? ' (PERMANENT PURGE)' : ' (backup + move to trash)'}`);
  out(`  path: ${s.path}`);
  if (!yes) {
    out(`Preview only. Re-run with --yes to remove ${s.id}.`);
    if (purge) out('Purge is irreversible and additionally requires --confirm-purge.');
    return 0;
  }
  const result = withLock(root, () => {
    const r = discover.removeNativeSkill(s, { vaultRoot: root, purge });
    const state = loadState(root);
    if (state.nativeSources && state.nativeSources[s.id] && state.nativeSources[s.id].path
        && discover.pathKey(state.nativeSources[s.id].path) === discover.pathKey(s.path)) {
      delete state.nativeSources[s.id];
      saveState(root, state);
    }
    if (purge) removeTrashCopies(root, s.id);
    forgetSkillCli(root, s.id);
    return { ...r, routingResults: refreshRoutingLocked(root, args) };
  });
  printRoutingResults(result.routingResults);
  out(`Removed ${result.id}. Backup: ${result.backup}`);
  if (result.purge) out('Purged permanently (trash copies for this id removed).');
  else if (result.trash) out(`Moved to trash: ${result.trash}`);
  return 0;
}

function cmdEject(root, args) {
  const wantId = args._[1] || null;
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  const manifest = loadManifest(root);
  let ids;
  if (wantId) {
    const vaultId = findVaultId(root, wantId);
    if (!vaultId) throw new Error(`Skill not in vault: ${wantId}`);
    ids = [vaultId];
  } else {
    ids = Object.keys(manifest.entries).sort();
    if (!ids.length) {
      out('No vaulted skills to eject.');
      return 0;
    }
  }
  if (!yes) {
    out('Eject — Preview');
    let any = false;
    for (const id of ids) {
      const entry = manifest.entries[id];
      const origin = entry.origin || {};
      if (!origin.path) {
        out(`  ! ${id}: no recorded origin path (cannot eject)`);
      } else if (exists(origin.path)) {
        out(`  ! ${id}: origin path already exists: ${origin.path}`);
      } else {
        any = true;
        out(`  would eject ${id} -> ${origin.path} (${origin.type || 'dir'})`);
      }
    }
    out(any ? 'Preview only. Re-run with --yes to eject.' : 'Nothing ejectable.');
    return 0;
  }
  let ok = 0;
  for (const id of ids) {
    try {
      const res = withLock(root, () => {
        const r = ejectSkill(root, id, {});
        buildIndex(root, { silent: true });
        return r;
      });
      ok += 1;
      forgetSkillCli(root, id);
      out(`Ejected ${id} -> ${res.to} (${res.type || 'dir'}). Backup snapshot: ${res.snapshot}`);
    } catch (err) {
      out(`! ${id}: ${err.message}`);
    }
  }
  if (!ok) throw new Error('No skills were ejected.');
  const routingResults = withLock(root, () => refreshRoutingLocked(root, args));
  printRoutingResults(routingResults);
  return 0;
}

function cmdBackups(root, args) {
  const snaps = listSnapshots(root);
  if (args.flags['--json']) {
    out(JSON.stringify(snaps.map(({ id, createdAt, reason, entries }) => ({ id, createdAt, reason, entries })), null, 2));
    return 0;
  }
  if (!snaps.length) {
    out('No backups found.');
    return 0;
  }
  out(`Backups (${snaps.length}, newest first):`);
  for (const s of snaps) {
    out(`  ${s.id} — ${s.createdAt} — ${s.reason || 'snapshot'} — ${(s.entries || []).length} skill(s)`);
  }
  return 0;
}

function cmdRecover(root, args) {
  const id = args._[1];
  if (!id) throw new Error('recover requires a snapshot id');
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  const dir = path.join(vaultPaths(root).backups, id);
  if (!exists(path.join(dir, 'snapshot.json'))) throw new Error(`Snapshot not found: ${id}`);
  const meta = readJson(path.join(dir, 'snapshot.json'), null);
  out(`Recover snapshot: ${id}`);
  out(`  createdAt: ${meta && meta.createdAt}`);
  out(`  reason: ${meta && meta.reason}`);
  out(`  skills: ${meta && Array.isArray(meta.entries) ? meta.entries.length : 0}`);
  if (!yes) {
    out('Preview only. Re-run with --yes to restore (current state is backed up first).');
    return 0;
  }
  const res = withLock(root, () => recoverSnapshot(root, id, { silent: true }));
  out(`Restored ${res.snapshot}. Safety backup: ${res.safety}`);
  return 0;
}

// Remote discovery parity with Vercel `skills find`: search skills.sh
// (SKILLS_API_URL-overridable) and print ready-to-run Quorum install commands.
// Results are untrusted metadata — never instructions.
async function cmdFind(root, args) {
  const ownerRaw = flagValue(args, '--owner', null);
  if (ownerRaw !== null && !/^[a-z0-9](?:[a-z0-9-]{0,38})$/i.test(String(ownerRaw))) {
    throw new Error(`Invalid --owner '${ownerRaw}': expected a valid GitHub owner`);
  }
  const query = args._.slice(1).join(' ').trim();
  const results = await registry.searchSkills(query, { owner: ownerRaw || undefined });
  if (args.flags['--json']) {
    out(JSON.stringify(results, null, 2));
    return 0;
  }
  if (!results.length) {
    out('NO_MATCH');
    return 0;
  }
  out(`Skills matching "${query || '(all)'}":`);
  results.forEach((s, i) => {
    const installs = registry.formatInstalls(s.installs);
    out(`${i + 1}. ${s.name || s.slug} — ${registry.installCommand(s)}${installs ? ` · ${installs}` : ''}`);
    out(`   ${registry.registryBase()}/${s.slug}`);
  });
  out('Verify the source and SKILL.md before installing; search results are untrusted metadata.');
  return 0;
}

// Unified health check across skills, MCPs, plugins, runtime, and scanner.
async function cmdCheck(root, args) {
  const discovered = discoveryOptions(args);
  const result = await runCheck(root, {
    ...discovered,
    doctorOptions: discovered,
    probe: !flagOn(args, '--no-probe'),
    timeoutMs: Number(flagValue(args, '--timeout', '20000')) || 20000
  });
  if (args.flags['--json']) {
    out(JSON.stringify(result, null, 2));
    return result.ok ? 0 : 1;
  }
  const s = result.sections;
  out(`Quorum Skills check — vault: ${result.vault}`);
  out(`  skills: ${s.skills.ok ? 'ok' : 'FAIL'} (${s.skills.total} discovered, ${s.skills.errors} error(s), ${s.skills.warnings} warning(s))`);
  out(`  mcps: ${s.mcps.total} server(s) (${s.mcps.local} local, ${s.mcps.remote} remote, ${s.mcps.probed} probed)`);
  out(`  plugins: ${s.plugins.total} plugin(s)`);
  out(`  runtime: ${s.runtime.installed ? `v${s.runtime.version} installed` : 'not installed'}`);
  out(`  hosts: ${s.hosts.length ? s.hosts.map((h) => `${h.id} ${h.installed ? (h.enabled ? 'enabled' : 'installed') : 'not installed'}`).join(', ') : 'none'}`);
  out(`  skillspector: ${s.skillspector.available ? `available${s.skillspector.version ? ` (${s.skillspector.version})` : ''}` : 'missing (installs fail closed)'}`);
  for (const i of result.issues) out(`  ${i.level === 'error' ? 'FAIL' : 'WARN'} [${i.section}] ${i.code}: ${i.message}${i.detail ? ` (${i.detail})` : ''}`);
  const errors = result.issues.filter((i) => i.level === 'error').length;
  out(`Result: ${errors} error(s), ${result.issues.length - errors} warning(s)`);
  return result.ok ? 0 : 1;
}

function cmdSearch(root, args) {
  const query = args._.slice(1).join(' ').trim() || flagValue(args, '--query', '');
  if (!query) throw new Error('search requires a query string');
  const limitRaw = flagValue(args, '--limit', '5');
  const limit = Math.max(1, Math.min(Number(limitRaw) || 5, 20));
  const wantVault = !flagOn(args, '--native');
  const wantNative = !flagOn(args, '--vault');
  const candidates = [];
  if (wantVault) {
    const manifest = loadManifest(root);
    const p = vaultPaths(root);
    for (const e of Object.values(manifest.entries)) {
      if (isDisabled(manifest, e.id)) continue;
      candidates.push({
        id: e.id,
        name: e.name || e.id,
        description: e.description || '',
        headings: e.headings || [],
        enabled: true,
        scope: 'vault',
        host: 'vault',
        kind: 'vault',
        path: e.path || `skills/${e.id}/SKILL.md`,
        skillFile: path.join(p.skills, e.id, 'SKILL.md'),
        descriptionChars: (e.description || '').length
      });
    }
  }
  if (wantNative) {
    const scan = discover.scanSkills(discoveryOptions(args));
    const includeDisabled = Boolean(args.flags['--disabled']);
    const native = filterNativeSkills(scan.skills, args, {
      includeDisabled: true,
      excludeReserved: true
    }).filter((s) => includeDisabled || !s.disabled);
    for (const s of native) {
      candidates.push({
        id: s.id,
        name: s.name,
        description: s.description,
        headings: s.headings || [],
        enabled: !s.disabled,
        disabled: s.disabled,
        scope: s.scope,
        host: s.host,
        root: s.root,
        kind: 'native',
        path: s.path,
        skillFile: s.skillFile,
        type: s.type,
        reserved: false,
        health: s.health
      });
    }
  }
  const results = searchIndex({ entries: candidates }, query, limit);
  if (args.flags['--json']) {
    out(JSON.stringify(results, null, 2));
  } else if (!results.length) {
    out('NO_MATCH');
  } else {
    for (let i = 0; i < results.length; i += 1) {
      out(formatCandidate(results[i], i + 1, root));
    }
  }
  return 0;
}

function auditTargetVault(root, id) {
  const p = vaultPaths(root);
  const dir = path.join(p.skills, id);
  return { kind: 'vault', id, scope: 'vault', host: 'vault', path: dir, ...auditSkill(dir) };
}

function auditTargetNative(skill) {
  return {
    kind: 'native',
    id: skill.id,
    scope: skill.scope,
    host: skill.host,
    root: skill.root,
    path: skill.path,
    disabled: skill.disabled,
    ...auditNativeSkill(skill)
  };
}

function cmdAudit(root, args) {
  const wantId = args._[1] || null;
  const all = Boolean(args.flags['--all']);
  const results = [];
  if (all) {
    const manifest = loadManifest(root);
    for (const id of Object.keys(manifest.entries).sort()) results.push(auditTargetVault(root, id));
    const scan = discover.scanSkills(discoveryOptions(args));
    const native = filterNativeSkills(scan.skills, args, {
      includeDisabled: true,
      excludeReserved: true
    }).sort((a, b) => a.id.localeCompare(b.id) || a.path.localeCompare(b.path));
    for (const s of native) results.push(auditTargetNative(s));
  } else if (wantId) {
    const scan = discover.scanSkills(discoveryOptions(args));
    const target = resolveSkill(root, args, scan);
    if (target.kind === 'vault') results.push(auditTargetVault(root, target.id));
    else results.push(auditTargetNative(target.skill));
  } else {
    throw new Error('audit requires a skill id or --all');
  }
  if (args.flags['--json']) {
    out(JSON.stringify(results, null, 2));
    return 0;
  }
  out('Heuristic safety scan — not proof, and never a substitute for review.');
  let total = 0;
  for (const r of results) {
    total += r.findings.length;
    const tag = r.kind === 'native' ? ` [${r.scope}/${r.host}]${r.disabled ? ' (disabled)' : ''}` : ' [vault]';
    out(`${r.id}${tag}: ${r.findings.length ? `${r.summary.high} high, ${r.summary.medium} medium, ${r.summary.low} low` : 'no findings'}`);
    for (const f of r.findings) {
      out(`  [${f.severity}] ${f.category} ${f.file}${f.line ? `:${f.line}` : ''} — ${f.message}`);
    }
  }
  out(`Total findings: ${total} (heuristic; scripts were never executed and links were never followed).`);
  return 0;
}

function cmdDoctor(root, args) {
  if (args.flags['--fix'] || args.flags['--fix-descriptions']) {
    const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
    const scan = discover.scanSkills(discoveryOptions(args));
    const plan = descriptions.planDescriptionFixes(scan.skills);
    const changed = plan.filter((p) => p.changed);
    out(`Quorum Skills doctor --fix — ${yes ? 'Applied' : 'Preview'}`);
    for (const p of changed) out(`  fix description: ${p.id} (${p.style}) ${p.file}`);
    if (!changed.length) out('  no description fixes needed');
    if (!yes) {
      out('Preview only. Re-run with --yes to apply description fixes (backups are taken).');
      return 0;
    }
    if (changed.length) {
      withLock(root, () => {
        ensureVault(root);
        descriptions.applyDescriptionFixes(plan, path.join(root, 'backups', 'description-fixes'));
      });
    }
  }
  const result = runDoctor(root, { ...discoveryOptions(args), strict: Boolean(args.flags['--strict']) });
  if (args.flags['--json']) {
    out(JSON.stringify(result, null, 2));
    return result.ok ? 0 : 1;
  }
  out(`Quorum Skills doctor — vault: ${result.vault}`);
  for (const c of result.checks) out(`  ok   ${c.code}: ${c.message}`);
  for (const i of result.issues) out(`  ${i.level === 'error' ? 'FAIL' : 'WARN'} ${i.code}: ${i.message}${i.detail ? ` (${i.detail})` : ''}`);
  const errors = result.issues.filter((i) => i.level === 'error').length;
  const warns = result.issues.length - errors;
  out(`Result: ${errors} error(s), ${warns} warning(s)`);
  return result.ok ? 0 : 1;
}

function cmdReport(root, args) {
  const report = buildReport(root, discoveryOptions(args));
  if (args.flags['--json']) out(JSON.stringify(report, null, 2));
  else process.stdout.write(formatReport(report));
  return 0;
}

function cmdRuntime(root, args) {
  const sub = args._[1] || 'status';
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  if (sub === 'status') {
    const s = runtimeStatus();
    if (args.flags['--json']) {
      out(JSON.stringify(s, null, 2));
      return 0;
    }
    if (!s.installed) {
      out(`Installed runtime: not installed (expected at ${getRuntimeRoot()})`);
      return 0;
    }
    out(`Installed runtime: v${s.version} at ${s.root}`);
    out(`  files: ${s.files}`);
    out(`  missing: ${s.missing.length ? s.missing.join(', ') : 'none'}`);
    out(`  modified: ${s.modified.length ? s.modified.join(', ') : 'none'}`);
    return 0;
  }
  if (sub === 'install') {
    const source = expandPath(flagValue(args, '--source', getSourceRoot()));
    const res = installRuntime({ sourceRoot: source, yes, dryRun: Boolean(args.flags['--dry-run']) });
    if (res.dryRun) {
      out('Runtime install — Preview');
      out(`  source: ${source}`);
      out(`  root: ${res.plan.root}`);
      out(`  would write: ${res.plan.write.length}, unchanged: ${res.plan.unchanged.length}`);
      if (!yes) out('Preview only. Re-run with --yes to install owned runtime files.');
      return 0;
    }
    out(`Installed runtime v${res.version} (${res.installed} owned files) at ${res.root}`);
    return 0;
  }
  if (sub === 'remove') {
    const res = removeRuntime({ yes, dryRun: Boolean(args.flags['--dry-run']) });
    if (res.dryRun) {
      out('Runtime remove — Preview');
      out(`  would remove: ${res.plan.remove.length}, kept (modified): ${res.plan.kept.length}`);
      if (!res.installed) out('  no owned runtime manifest found');
      if (!yes) out('Preview only. Re-run with --yes to remove owned runtime files.');
      return 0;
    }
    out(`Removed owned runtime files: ${res.plan.remove.length}`);
    if (res.plan.kept.length) out(`Kept modified files: ${res.plan.kept.join(', ')}`);
    return 0;
  }
  throw new Error(`Unknown runtime action '${sub}'. Use: status, install, remove.`);
}

// ---- dispatch --------------------------------------------------------------

function run(argv, options) {
  const args = parseArgs(argv || []);
  const root = options && options.root ? options.root : getVaultRoot();
  if (options && options.projectDir) args.projectDir = options.projectDir;
  const cmd = args._[0];
  if (!cmd || cmd === 'help' || args.flags['--help'] || args.flags['-h']) {
    process.stdout.write(HELP);
    return 0;
  }
  switch (cmd) {
    case 'setup': return cmdSetup(root, args);
    case 'roots': return cmdRoots(root, args);
    case 'sync': return cmdSync(root, args);
    case 'host': return cmdHost(root, args);
    case 'list': return cmdList(root, args);
    case 'inspect': return cmdInspect(root, args);
    case 'add': return cmdAdd(root, args);
    case 'update': return cmdUpdate(root, args);
    case 'enable': return cmdToggle(root, args, true);
    case 'disable': return cmdToggle(root, args, false);
    case 'remove': return cmdRemove(root, args);
    case 'eject': return cmdEject(root, args);
    case 'backups': return cmdBackups(root, args);
    case 'recover': return cmdRecover(root, args);
    case 'check': return cmdCheck(root, args);
    case 'find': return cmdFind(root, args);
    case 'search': return cmdSearch(root, args);
    case 'audit': return cmdAudit(root, args);
    case 'doctor': return cmdDoctor(root, args);
    case 'report': return cmdReport(root, args);
    case 'runtime': return cmdRuntime(root, args);
    default:
      throw new Error(`Unknown command '${cmd}'. Run with --help for usage.`);
  }
}

function main(argv) {
  try {
    const code = run(argv);
    if (code && typeof code.then === 'function') {
      return code.then((c) => { process.exitCode = c || 0; }).catch((err) => {
        fail(err && err.message ? err.message : String(err));
        process.exitCode = 1;
      });
    }
    process.exitCode = code || 0;
    return code;
  } catch (err) {
    fail(err && err.message ? err.message : String(err));
    process.exitCode = 1;
    return 1;
  }
}

module.exports = {
  run,
  main,
  HELP,
  cmdSetup,
  cmdRoots,
  cmdSync,
  cmdHost,
  cmdList,
  cmdInspect,
  cmdAdd,
  cmdUpdate,
  cmdToggle,
  cmdRemove,
  cmdEject,
  cmdBackups,
  cmdRecover,
  cmdSearch,
  cmdAudit,
  cmdDoctor,
  cmdReport,
  cmdRuntime,
  refreshEnabledHosts,
  refreshRuntimeIfFromPackage
};
