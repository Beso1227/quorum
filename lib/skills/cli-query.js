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
  out(
    `  skills: ${s.skills.ok ? 'ok' : 'FAIL'} (${s.skills.total} discovered, ${s.skills.errors} error(s), ${s.skills.warnings} warning(s))`
  );
  out(`  mcps: ${s.mcps.total} server(s) (${s.mcps.local} local, ${s.mcps.remote} remote, ${s.mcps.probed} probed)`);
  out(`  plugins: ${s.plugins.total} plugin(s)`);
  out(`  runtime: ${s.runtime.installed ? `v${s.runtime.version} installed` : 'not installed'}`);
  out(
    `  hosts: ${s.hosts.length ? s.hosts.map((h) => `${h.id} ${h.installed ? (h.enabled ? 'enabled' : 'installed') : 'not installed'}`).join(', ') : 'none'}`
  );
  out(
    `  skillspector: ${s.skillspector.available ? `available${s.skillspector.version ? ` (${s.skillspector.version})` : ''}` : 'missing (installs fail closed)'}`
  );
  for (const i of result.issues)
    out(
      `  ${i.level === 'error' ? 'FAIL' : 'WARN'} [${i.section}] ${i.code}: ${i.message}${i.detail ? ` (${i.detail})` : ''}`
    );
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
    out(
      `${r.id}${tag}: ${r.findings.length ? `${r.summary.high} high, ${r.summary.medium} medium, ${r.summary.low} low` : 'no findings'}`
    );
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
  for (const i of result.issues)
    out(`  ${i.level === 'error' ? 'FAIL' : 'WARN'} ${i.code}: ${i.message}${i.detail ? ` (${i.detail})` : ''}`);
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

module.exports = { cmdFind, cmdCheck, cmdSearch, cmdAudit, cmdDoctor, cmdReport, cmdRuntime };
