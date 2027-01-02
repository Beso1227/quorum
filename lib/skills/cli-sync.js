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

function cmdSyncNative(root, args) {
  if (flagValue(args, '--accept-incoming', null))
    throw new Error('--accept-incoming requires vault mode (opt in with `setup --agent opencode --vault --yes`).');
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
    out(
      'Preview only. Re-run with --yes to write routing blocks' +
        (fixDesc ? ' and apply description fixes (backups are taken).' : '.')
    );
    return 0;
  }
  const result = withLock(root, () => {
    ensureVault(root);
    if (fixDesc) descriptions.applyDescriptionFixes(descPlan, path.join(root, 'backups', 'description-fixes'));
    let freshTargets = collectRoutingTargets(root, args, discover.scanSkills(discoveryOptions(args)));
    if (projectOnly) freshTargets = freshTargets.filter((t) => t.scope === 'project');
    const applied = freshTargets.map((t) => ({
      host: t.host,
      scope: t.scope,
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
    const adopted = scanAndAdopt(root, {
      dryRun: false,
      keep: loadManifest(root).keep || [],
      roots: roots.length ? roots : undefined
    });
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

module.exports = { cmdSync };
