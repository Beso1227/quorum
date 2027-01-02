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
  return (
    typeof input === 'string' &&
    (input.includes('/') ||
      input.includes('\\') ||
      input.startsWith('~') ||
      input.startsWith('.') ||
      exists(expandPath(input)))
  );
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
  return filterNativeSkills(s.skills, args, { includeDisabled: true }).filter(
    (x) => x.id.toLowerCase() === String(id).toLowerCase()
  );
}

function ambiguousError(id, matches) {
  const lines = matches.map((m) => `  - ${m.path} [${m.scope}/${m.host}]`).join('\n');
  return new Error(
    `Skill '${id}' exists in multiple roots; select one with --root DIR, --scope, --host, or pass the path:\n${lines}`
  );
}

function resolveSkill(root, args, scan) {
  const input = args._[1];
  if (!input) throw new Error('A skill id or path is required.');
  const discovered = scan || discover.scanSkills(discoveryOptions(args));
  if (isPathLike(input)) {
    const abs = path.resolve(expandPath(input));
    const key = discover.pathKey(abs);
    const inScan = discovered.skills.find(
      (s) => discover.pathKey(s.path) === key || discover.pathKey(s.skillFile) === key
    );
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
  const nativeMatches = filterNativeSkills(discovered.skills, args, { includeDisabled: true }).filter(
    (s) => s.id.toLowerCase() === String(input).toLowerCase()
  );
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
    for (const q of report.quarantined)
      out(`    ! ${q.id} (${q.reason}) <- ${q.source || (q.origin && q.origin.path)}`);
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
  if (!exists(path.join(source, 'bin', 'quorum-skills.js')))
    return { skipped: true, reason: 'no packaged runtime source' };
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
    case 'node':
      return `node "${file}"`;
    case 'python':
      return `python "${file}"`;
    case 'shell':
      return `bash "${file}"`;
    case 'powershell':
      return `powershell -ExecutionPolicy Bypass -File "${file}"`;
    default:
      return `"${file}"`;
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
      s.cliEntries = recorded.map((e) => ({
        name: e.name,
        kind: e.kind,
        shim: e.shim,
        target: e.target,
        command: e.shim || e.target
      }));
      continue;
    }
    const dir = s.dir || (s.type === 'dir' ? s.path : null);
    if (dir) {
      try {
        s.cliEntries = cliBundle.detectCliEntries(dir).map((e) => ({ ...e, command: cliCommandFor(e) }));
      } catch (_) {
        s.cliEntries = [];
      }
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
  if (
    state.nativeSources &&
    state.nativeSources[id] &&
    (state.nativeSources[id].cli || state.nativeSources[id].verification)
  ) {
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
  const genericFile = instructionsFlag
    ? expandPath(instructionsFlag)
    : (genericOpt && genericOpt.instructionsFile) || null;
  if (genericFile && !targets.some((t) => discover.pathKey(t.file) === discover.pathKey(genericFile))) {
    targets.push({
      host: 'generic',
      scope: 'global',
      file: genericFile,
      skills: scan.skills.filter((s) => s.scope === 'global' && !s.reserved)
    });
  }
  return targets;
}

function printRoutingPreview(targets, applied) {
  for (const target of targets || []) {
    const preview = routing.previewRoutingFile(target.file, target.skills, {
      shadowedGlobalIds: target.shadowedGlobalIds
    });
    out(
      `  routing [${target.host}/${target.scope}] ${target.file} — ${preview.changed ? (applied ? 'would update' : 'would update') : 'up to date'}`
    );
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
  out(
    `  skillspector: ${scan.tier}${scan.recommendation ? ` (${scan.recommendation})` : ''}${scan.score !== null && scan.score !== undefined ? ` score=${scan.score}` : ''}`
  );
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
      throw new Error(
        `Vault contains ${Object.keys(manifest.entries).length} skill(s); run \`eject --yes\` before switching to native-first mode.`
      );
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
    if (skillDir)
      files.push(
        path.join(skillDir, 'quorum-skill-manager', 'SKILL.md'),
        path.join(skillDir, 'quorum-update', 'SKILL.md')
      );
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
  } catch (_) {
    /* ignore */
  }
}

// ---- commands --------------------------------------------------------------

const HOST_ALIASES = {
  claude: 'claude-code-compat',
  'claude-code': 'claude-code-compat',
  gemini: 'gemini-cli',
  copilot: 'github-copilot',
  roo: 'roo-code',
  agents: 'agents-compat'
};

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

module.exports = {
  out,
  fail,
  flagValue,
  flagList,
  flagOn,
  expandPath,
  isPathLike,
  discoveryOptions,
  pathFilters,
  filterNativeSkills,
  findVaultId,
  findNativeMatches,
  ambiguousError,
  resolveSkill,
  auditNativeSkill,
  printScanReport,
  collectKeep,
  refreshRuntimeIfFromPackage,
  cliCommandFor,
  enrichSkillsWithCli,
  printVerification,
  forgetSkillCli,
  collectRoutingTargets,
  printRoutingPreview,
  printRoutingResults,
  applyRoutingTargets,
  refreshRoutingLocked,
  printScanInfo,
  refreshEnabledHosts,
  resolveSetupModes,
  opencodeMechanism,
  hostPlan,
  installHostFor,
  removeTrashCopies,
  normalizeHostArg,
  hostSkillRoot,
  inferScopeForDir,
  routingFileFor,
  auditTargetVault,
  auditTargetNative
};
