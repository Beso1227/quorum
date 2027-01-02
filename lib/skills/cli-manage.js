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
    tokenEstimateRough: Math.ceil((e.description || '').length / 4)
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
    out(
      `  [${r.scope}/${r.host}] ${r.path} — ${r.exists ? `${r.skills} skill(s)` : 'missing'}${r.custom ? ' (custom)' : ''}`
    );
  }
  if (mode !== 'native') {
    out(`Vaulted skills: ${rows.length}`);
    for (const r of rows) {
      out(
        `  ${r.enabled ? '[on ]' : '[off]'} ${r.id} — ${r.source} — ~${r.tokenEstimateRough} desc tokens — ${r.description ? r.description.slice(0, 100) : '(no description)'}`
      );
    }
  }
  if (mode !== 'vault') {
    const scopeCounts = { global: 0, project: 0, custom: 0 };
    for (const s of nativeAll) {
      if (scopeCounts[s.scope] !== undefined) scopeCounts[s.scope] += 1;
    }
    out(
      `Native discovered skills: ${nativeDiscovered.length} (global ${scopeCounts.global}, project ${scopeCounts.project}, custom ${scopeCounts.custom})`
    );
    for (const n of nativeDiscovered) {
      out(
        `  [${n.scope}/${n.host}] ${n.id}${n.reserved ? ' (reserved)' : ''}${n.duplicate ? ' (duplicate)' : ''} — ${n.description ? n.description.slice(0, 100) : '(no description)'} — ${n.path}`
      );
    }
    if (includeDisabled && nativeDisabled.length) {
      out(`Native disabled skills: ${nativeDisabled.length}`);
      for (const n of nativeDisabled) {
        out(
          `  [off] [${n.scope}/${n.host}] ${n.id} — ${n.description ? n.description.slice(0, 100) : '(no description)'} — ${n.path}`
        );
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
    out(
      `  health: ${payload.health.ok ? 'ok' : 'invalid'}${errs.length ? ` — ${errs.map((e) => e.message).join('; ')}` : ''}${warns.length ? ` (${warns.map((w) => w.message).join('; ')})` : ''}`
    );
  }
  out(`  path: ${payload.skillFile}`);
  if (payload.kind === 'vault') {
    out(`  hash: ${payload.hash || '(none)'}`);
    out(
      `  origin: ${payload.origin && payload.origin.path ? `${payload.origin.path} (${payload.origin.type || 'dir'})` : '(none recorded)'}`
    );
    out(
      `  source: ${payload.source && payload.source.type ? payload.source.type : 'unknown'}${payload.source && payload.source.url ? ` ${payload.source.url}${payload.source.commit ? ` @ ${payload.source.commit}` : ''}` : ''}`
    );
  } else if (payload.source) {
    out(
      `  source: ${payload.source.type || 'unknown'}${payload.source.url ? ` ${payload.source.url}${payload.source.commit ? ` @ ${payload.source.commit}` : ''}` : payload.source.path ? ` ${payload.source.path}` : ''}`
    );
  }
  out(`  files: ${payload.files.length}`);
  for (const f of payload.files) {
    out(`    - ${f.type === 'dir' ? 'dir' : f.type === 'symlink' ? `link -> ${f.target}` : `${f.size} B`} ${f.path}`);
  }
  out(
    `  audit: ${payload.audit.findings.length ? `${payload.audit.summary.high} high, ${payload.audit.summary.medium} medium, ${payload.audit.summary.low} low (heuristic, not proof)` : 'no findings (heuristic, not proof)'}`
  );
  return 0;
}

const HOST_ALIASES = {
  claude: 'claude-code-compat',
  'claude-code': 'claude-code-compat',
  gemini: 'gemini-cli',
  copilot: 'github-copilot',
  roo: 'roo-code',
  agents: 'agents-compat'
};

function cmdAdd(root, args) {
  const source = args._[1];
  if (!source) throw new Error('add requires a local path or git URL');
  const ref = flagValue(args, '--ref', null);
  const subPath = flagValue(args, '--path', null);
  const skill = flagValue(args, '--skill', null) || flagValue(args, '-s', null);
  if (flagOn(args, '--list')) {
    let listed = listSourceSkills(source, { skill, ref, path: flagValue(args, '--path', null) });
    if (skill && skill.includes('*')) {
      const re = new RegExp(
        `^${skill
          .split('*')
          .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          .join('.*')}$`,
        'i'
      );
      listed = listed.filter((s) => re.test(s.id));
    }
    out(`Skills in ${source}:`);
    if (!listed.length) out('  (none found)');
    for (const s of listed)
      out(`  ${s.id}${s.name && s.name !== s.id ? ` (${s.name})` : ''}${s.description ? ` — ${s.description}` : ''}`);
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
  if (scopeArg && !['global', 'project'].includes(scopeArg))
    throw new Error(`Unknown --scope '${scopeArg}'. Use global or project.`);
  const hostArg = normalizeHostArg(
    flagValue(args, '--host', null) || flagValue(args, '--agent', null) || flagValue(args, '-a', null) || 'opencode'
  );
  const projectDir = flagValue(args, '--project', null)
    ? expandPath(flagValue(args, '--project', null))
    : process.cwd();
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
    allowUnsafeLinks: flagOn(args, '--allow-unsafe-links'),
    baseline: flagValue(args, '--baseline', null) ? expandPath(flagValue(args, '--baseline', null)) : null
  });
  const p = result.preview;
  out(`Add skill: ${p.id} — ${yes ? 'Applied' : 'Preview'}`);
  out(
    `  source: ${p.source.type}${p.source.url ? ` ${p.source.url}` : p.source.path ? ` ${p.source.path}` : ''}${p.source.ref ? ` ref=${p.source.ref}` : ''}${p.source.commit ? ` commit=${p.source.commit}` : ''}`
  );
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
    out(
      `  instructions: ${routingFile || `routing: unsupported for host '${hostArg}'`} (routing refreshed on install)`
    );
  }
  printScanInfo(p.scan);
  for (const e of p.cliEntries || []) out(`  CLI detected: ${e.name} (${e.kind}) — shim will be installed on apply`);
  out(
    `  audit (heuristic, not proof): ${p.audit.findings.length ? `${p.audit.summary.high} high, ${p.audit.summary.medium} medium, ${p.audit.summary.low} low` : 'no findings'}`
  );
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
      const targets = collectRoutingTargets(root, args, discover.scanSkills(discoveryOptions(args))).filter(
        (t) => discover.pathKey(t.file) === discover.pathKey(routingFile)
      );
      if (targets.length) {
        const applied = withLock(root, () =>
          targets.map((t) => ({
            host: t.host,
            scope: t.scope,
            ...routing.applyRoutingFile(root, t.file, t.skills, { shadowedGlobalIds: t.shadowedGlobalIds })
          }))
        );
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
    const vaultIds = Object.values(manifest.entries)
      .filter((e) => e.source && e.source.type === 'git')
      .map((e) => e.id);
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
      result =
        kind === 'vault'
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
      out(
        `  audit (heuristic, not proof): ${result.audit.summary.high} high, ${result.audit.summary.medium} medium, ${result.audit.summary.low} low`
      );
      for (const f of result.audit.findings)
        out(`    [${f.severity}] ${f.file}:${f.line} ${f.category} — ${f.message}`);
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
  out(
    `${enabled ? 'Enable' : 'Disable'} native skill: ${s.id} [${s.scope}/${s.host}] (currently ${currently ? 'enabled' : 'disabled'})`
  );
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
  out(
    `Remove native skill: ${s.id} [${s.scope}/${s.host}]${purge ? ' (PERMANENT PURGE)' : ' (backup + move to trash)'}`
  );
  out(`  path: ${s.path}`);
  if (!yes) {
    out(`Preview only. Re-run with --yes to remove ${s.id}.`);
    if (purge) out('Purge is irreversible and additionally requires --confirm-purge.');
    return 0;
  }
  const result = withLock(root, () => {
    const r = discover.removeNativeSkill(s, { vaultRoot: root, purge });
    const state = loadState(root);
    if (
      state.nativeSources &&
      state.nativeSources[s.id] &&
      state.nativeSources[s.id].path &&
      discover.pathKey(state.nativeSources[s.id].path) === discover.pathKey(s.path)
    ) {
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
    out(
      JSON.stringify(
        snaps.map(({ id, createdAt, reason, entries }) => ({ id, createdAt, reason, entries })),
        null,
        2
      )
    );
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

module.exports = { cmdList, cmdInspect, cmdAdd, cmdUpdate, cmdToggle, cmdRemove, cmdEject, cmdBackups, cmdRecover };
