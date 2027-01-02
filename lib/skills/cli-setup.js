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

const shared = require('./cli-shared');
const {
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
} = shared;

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
  const mode = args.flags['--dry-run'] || !yes ? 'Preview' : 'Applied';
  out(`Quorum Skills setup — ${mode}`);
  out(`  vault: ${destination}`);
  out(`  agent: ${plan.agent}`);
  out(`  mode: ${plan.vault ? 'vault (opt-in)' : 'native-first (default)'}`);
  out(`  mechanism: ${plan.mechanism}`);
  out(`  verification: ${plan.verification} (live acceptance required before claiming verified)`);
  out(
    `  discovered: ${scan.skills.length} skill(s) across ${scan.roots.filter((r) => r.exists).length} existing root(s)`
  );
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
    out(
      'Vault storage enabled (no automatic routing rules). Vaulted skills are loaded by reading <vault>/skills/<id>/SKILL.md.'
    );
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
    try {
      stat = fs.statSync(abs);
    } catch (_) {
      stat = null;
    }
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
      const mechanism =
        s.id === 'opencode' ? opencodeMechanism(isVaultMode(root)) : 'explicit paths only (manual verification)';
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
          if (f.path)
            out(
              `  ${key}: ${f.state || (f.blockHash ? 'managed block' : 'present')} — ${f.path}${f.owned === false ? ' (unowned)' : ''}`
            );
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
      files: target === 'opencode' ? [opencodePaths().managerSkillFile] : hostPlan(root, target, args, { vault }).files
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
    const result = withLock(root, () =>
      target === 'opencode' ? removeOpenCodeBundle(root) : removeGenericBundle(root)
    );
    out(`Removed owned host files for ${target}: ${result.removed.length}`);
    for (const r of result.removed) out(`  - ${r}`);
    for (const s of result.skipped) out(`  skipped ${s.path}: ${s.reason}`);
    return 0;
  }
  return 0;
}

module.exports = { cmdSetup, cmdRoots, cmdHost };
