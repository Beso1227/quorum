// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const path = require('path');
const {
  parseArgs,
  getVaultRoot,
  getQuorumHome,
  getSourceRoot,
  getRuntimeVersion,
  getHome,
  exists,
  readJson,
  formatBytes,
  normalizeText,
  validateSkillId,
  isInstalledRuntime,
  log,
  warn
} = require('./util');
const {
  RESERVED_IDS,
  vaultPaths,
  ensureVault,
  loadManifest,
  saveManifest,
  loadState,
  saveState,
  withLock,
  recoverJournal,
  scanCandidates,
  scanAndAdopt,
  acceptIncoming,
  setEnabled,
  isDisabled,
  removeSkill,
  ejectSkill,
  inspectEntry,
  listInventory
} = require('./vault');
const { buildIndex, readIndex } = require('./catalog');
const { searchVault, searchIndex, formatCandidate } = require('./search');
const { addSkill, updateSkill, listChanged } = require('./sources');
const { listSnapshots, recoverSnapshot } = require('./backup');
const { auditSkill } = require('./audit');
const { runDoctor } = require('./doctor');
const { buildReport, formatReport } = require('./report');
const { opencodePaths } = require('./hosts');
const {
  installOpenCodeBundle,
  disableOpenCodeBundle,
  enableOpenCodeBundle,
  removeOpenCodeBundle,
  opencodeStatus,
  setRouterModel,
  installGenericBundle,
  disableGenericBundle,
  enableGenericBundle,
  removeGenericBundle,
  genericStatus,
  hostStatus
} = require('./opencode');
const { installRuntime, removeRuntime, runtimeStatus } = require('./runtime');

const HELP = `Quorum Skills — local skill vault, router, and manager

Usage:
  npx @bhany_24/quorum skills <command> [options]
  node <home>/.quorum/bin/quorum-skills.js <command> [options]

Commands:
  setup --agent opencode|generic [options]   Preview, then adopt, index, install host files
      generic options: --skill-dir DIR --instructions-file FILE --rule-file FILE
      setup options:   --keep ID[,ID] --router-model provider/model --dry-run --yes
  sync [--yes] [--accept-incoming ID] [--root DIR ...]
                                             Re-scan global skill roots; adopt new entries
  list [--all|--native|--vault] [--json]     Inventory of vaulted, kept, disabled, quarantined skills
  inspect <id> [--json]                      Metadata, origin, files, routing status, audit summary
  add <local-path|git-url> [--ref REF] [--path SUBPATH] [--skill ID] [--id ID]
      [--keep] [--keep-dir DIR] [--dry-run] [--yes]
                                             Stage, validate, scan, then copy into vault or keep native
  update [id] [--check] [--yes]              Explicit git-sourced refresh (preview unless --yes)
  enable <id> --yes | disable <id> --yes     Include/exclude a vaulted skill in catalog and router
  remove <id> [--purge --confirm-purge] [--yes]
                                             Back up, move to trash; purge only on second confirmation
  eject [id] [--yes]                         Move vaulted skill(s) back to recorded host origins
  backups                                    List vault snapshots
  recover <snapshot-id> [--yes]              Restore a snapshot (backs up current state first)
  search "<query>" [--limit 5] [--json]      Local deterministic shortlist (no model/network)
  audit <id>|--all [--json]                  Read-only heuristic safety scan (not proof)
  doctor [--json]                            Schema, locks, hashes, ownership, rule blocks, git
  report [--json]                            Rough prompt "x-ray" token report
  host status [opencode|generic] [--json]    Host mechanism tier, owned files, verification status
  host install opencode [--router-model provider/model] [--yes]
  host install generic --skill-dir DIR [--instructions-file FILE] [--rule-file FILE] [--yes]
  host enable|disable|remove opencode|generic [--yes]
  router model [provider/model] [--unset] [--yes]
                                             Inspect or set the OpenCode router subagent model
  runtime status | install [--source DIR] [--yes] | remove [--dry-run] [--yes]
                                             Installed runtime under ~/.quorum/bin and ~/.quorum/lib

Safety:
  - Preview is the default. Mutating commands change nothing without --yes.
  - Backups are kept (newest three) before replace/destructive actions.
  - Vaulted skills are loaded by reading <vault>/skills/<id>/SKILL.md.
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

function expandPath(p) {
  if (!p) return p;
  let value = String(p);
  if (value === '~' || value.startsWith('~/') || value.startsWith('~\\')) {
    value = path.join(getHome(), value.slice(2));
  }
  return path.resolve(value);
}

function isVaultPath(p) {
  const base = path.resolve(getVaultRoot());
  const abs = path.resolve(p);
  const key = process.platform === 'win32' ? (s) => s.toLowerCase() : (s) => s;
  return key(abs) === key(base) || key(abs).startsWith(key(base) + path.sep);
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
  return values.filter((v) => !isVaultPath(v));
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

function refreshEnabledHosts(root) {
  const state = loadState(root);
  const results = [];
  if (state.hosts.opencode && state.hosts.opencode.enabled) {
    installOpenCodeBundle(root, { routerModel: state.routerModel });
    results.push('opencode');
  }
  if (state.hosts.generic && state.hosts.generic.enabled) {
    installGenericBundle(root, state.hosts.generic.options || {});
    results.push('generic');
  }
  return results;
}

function hostPlan(root, agent, args) {
  if (agent === 'opencode') {
    const p = opencodePaths();
    return {
      agent: 'opencode',
      mechanism: 'verified adapter: auto-loaded plugin rules + isolated router subagent + manager skill',
      verification: 'unverified',
      files: [p.managerSkillFile, p.routerAgentFile, p.pluginFile],
      routerModel: flagValue(args, '--router-model', undefined)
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
    if (skillDir) files.push(path.join(skillDir, 'quorum-skill-manager', 'SKILL.md'));
    if (instructionsFile) files.push(instructionsFile);
    if (ruleFile) files.push(ruleFile);
    return {
      agent: 'generic',
      mechanism: 'explicit paths only (marked rule block / standalone rule file / manager skill dir)',
      verification: 'unverified',
      files,
      options: { skillDir, instructionsFile, ruleFile }
    };
  }
  throw new Error(`Unknown agent '${agent}'. Stage 1 supports: opencode, generic.`);
}

function installHostFor(root, agent, args) {
  if (agent === 'opencode') {
    const model = args.flags['--router-model'] !== undefined ? flagValue(args, '--router-model', null) : undefined;
    return installOpenCodeBundle(root, { routerModel: model });
  }
  if (agent === 'generic') {
    const skillDir = flagValue(args, '--skill-dir', undefined);
    const instructionsFile = flagValue(args, '--instructions-file', undefined);
    const ruleFile = flagValue(args, '--rule-file', undefined);
    return installGenericBundle(root, {
      skillDir: skillDir ? expandPath(skillDir) : undefined,
      instructionsFile: instructionsFile ? expandPath(instructionsFile) : undefined,
      ruleFile: ruleFile ? expandPath(ruleFile) : undefined
    });
  }
  throw new Error(`Unknown agent '${agent}'. Stage 1 supports: opencode, generic.`);
}

// ---- commands --------------------------------------------------------------

function cmdSetup(root, args) {
  const agent = flagValue(args, '--agent', null);
  if (!agent) throw new Error('setup requires --agent opencode|generic');
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  const keep = collectKeep(args);
  const plan = hostPlan(root, agent, args);
  const roots = flagList(args, '--root');
  const scan = scanCandidates({ roots: roots.length ? roots : undefined });
  const previewReport = scanAndAdopt(root, { dryRun: true, keep, roots: roots.length ? roots : undefined }).report;
  const destination = getVaultRoot();
  const mode = (args.flags['--dry-run'] || !yes) ? 'Preview' : 'Applied';
  out(`Quorum Skills setup — ${mode}`);
  out(`  vault: ${destination}`);
  out(`  agent: ${plan.agent}`);
  out(`  mechanism: ${plan.mechanism}`);
  out(`  verification: ${plan.verification} (live acceptance required before claiming verified)`);
  out(`  host files:`);
  for (const f of plan.files) out(`    - ${f}`);
  if (keep.length) out(`  keep native: ${keep.join(', ')}`);
  printScanReport(previewReport, true);
  if (!yes) {
    out('Preview only. Re-run with --yes to mutate the vault and install host files.');
    return 0;
  }
  const result = withLock(root, () => {
    ensureVault(root);
    const manifest = loadManifest(root);
    const mergedKeep = [...new Set([...(manifest.keep || []), ...keep])].filter((id) => validateSkillId(id) === null);
    manifest.keep = mergedKeep;
    saveManifest(root, manifest);
    const adopted = scanAndAdopt(root, { dryRun: false, keep: mergedKeep, roots: roots.length ? roots : undefined });
    saveManifest(root, adopted.manifest);
    buildIndex(root);
    const host = installHostFor(root, agent, args);
    const state = loadState(root);
    state.runtimeVersion = getRuntimeVersion();
    saveState(root, state);
    return { report: adopted.report, host };
  });
  refreshRuntimeIfFromPackage();
  out('');
  printScanReport(result.report, false);
  out(`Host bundle installed for ${agent}. Verification status: unverified.`);
  out('Vaulted skills are loaded by reading <vault>/skills/<id>/SKILL.md (native @id invocation does not apply).');
  return 0;
}

function cmdSync(root, args) {
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  const acceptId = flagValue(args, '--accept-incoming', null);
  const roots = flagList(args, '--root');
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
  if (!yes) {
    out('Preview only. Re-run with --yes to adopt new entries, rebuild the catalog, and refresh host files.');
    return 0;
  }
  const result = withLock(root, () => {
    ensureVault(root);
    const adopted = scanAndAdopt(root, { dryRun: false, keep: loadManifest(root).keep || [], roots: roots.length ? roots : undefined });
    buildIndex(root);
    const hosts = refreshEnabledHosts(root);
    return { report: adopted.report, hosts };
  });
  refreshRuntimeIfFromPackage();
  out('');
  printScanReport(result.report, false);
  out(`Catalog rebuilt. Refreshed host bundles: ${result.hosts.length ? result.hosts.join(', ') : 'none enabled'}.`);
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
        ? 'verified adapter: auto-loaded plugin rules + isolated router subagent + manager skill'
        : 'explicit paths only (manual verification)';
      out(`${s.id}: ${s.installed ? (s.enabled ? 'enabled' : 'disabled') : 'not installed'}`);
      out(`  mechanism: ${mechanism}`);
      out(`  verification: ${s.verification || 'unverified'}`);
      if (s.id === 'opencode') out(`  router model: ${s.routerModel || 'inherits parent model'}`);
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
    throw new Error(`Unknown host '${target}'. Stage 1 supports: opencode, generic.`);
  }
  if (sub === 'install') {
    const plan = hostPlan(root, target, args);
    out(`Host install ${target} — ${yes ? 'Applied' : 'Preview'}`);
    out(`  mechanism: ${plan.mechanism}`);
    out(`  verification: ${plan.verification}`);
    for (const f of plan.files) out(`  file: ${f}`);
    if (plan.routerModel) out(`  router model: ${plan.routerModel}`);
    if (!yes) {
      out('Preview only. Re-run with --yes to write owned host files.');
      return 0;
    }
    withLock(root, () => {
      ensureVault(root);
      installHostFor(root, target, args);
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
  const inv = listInventory(root);
  const filter = args.flags['--native'] ? 'native' : args.flags['--vault'] ? 'vault' : 'all';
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
  const payload = {
    vaultRoot: getVaultRoot(),
    vault: filter === 'native' ? [] : rows,
    nativeKeep: filter === 'vault' ? [] : inv.nativeKeep,
    quarantined: filter === 'vault' || filter === 'all' ? inv.quarantined : []
  };
  if (args.flags['--json']) {
    out(JSON.stringify(payload, null, 2));
    return 0;
  }
  out(`Vault: ${payload.vaultRoot}`);
  if (filter !== 'native') {
    out(`Vaulted skills: ${rows.length}`);
    for (const r of rows) {
      out(`  ${r.enabled ? '[on ]' : '[off]'} ${r.id} — ${r.source} — ~${r.tokenEstimateRough} desc tokens — ${r.description ? r.description.slice(0, 100) : '(no description)'}`);
    }
  }
  if (filter !== 'vault') {
    out(`Native kept skills: ${inv.nativeKeep.length}${inv.nativeKeep.length ? ` (${inv.nativeKeep.join(', ')})` : ''}`);
  }
  if (payload.quarantined.length) {
    out(`Quarantined copies: ${payload.quarantined.length}`);
    for (const q of payload.quarantined) out(`  ! ${q.id}: ${q.reason} (${q.path})`);
  }
  return 0;
}

function cmdInspect(root, args) {
  const id = args._[1];
  if (!id) throw new Error('inspect requires a skill id');
  const info = inspectEntry(root, id);
  if (!info) throw new Error(`Skill not in vault: ${id}`);
  const audit = auditSkill(info.path);
  const e = info.entry;
  const payload = {
    id,
    name: e.name,
    description: e.description,
    headings: e.headings || [],
    enabled: info.enabled,
    routing: info.enabled ? 'included in catalog and router' : 'disabled (excluded from catalog and router)',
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
  if (args.flags['--json']) {
    out(JSON.stringify(payload, null, 2));
    return 0;
  }
  out(`Skill: ${id}`);
  out(`  name: ${e.name || id}`);
  out(`  description: ${e.description || '(none)'}`);
  out(`  enabled: ${info.enabled ? 'yes' : 'no'} — ${payload.routing}`);
  out(`  hash: ${e.hash || '(none)'}`);
  out(`  path: ${info.skillFile}`);
  out(`  origin: ${e.origin && e.origin.path ? `${e.origin.path} (${e.origin.type || 'dir'})` : '(none recorded)'}`);
  out(`  source: ${e.source && e.source.type ? e.source.type : 'unknown'}${e.source && e.source.url ? ` ${e.source.url}${e.source.commit ? ` @ ${e.source.commit}` : ''}` : ''}`);
  out(`  files: ${info.files.length}`);
  for (const f of info.files) out(`    - ${f.type === 'dir' ? 'dir' : f.type === 'symlink' ? `link -> ${f.target}` : `${f.size} B`} ${f.path}`);
  out(`  audit: ${audit.findings.length ? `${audit.summary.high} high, ${audit.summary.medium} medium, ${audit.summary.low} low (heuristic, not proof)` : 'no findings (heuristic, not proof)'}`);
  return 0;
}

function cmdAdd(root, args) {
  const source = args._[1];
  if (!source) throw new Error('add requires a local path or git URL');
  const ref = flagValue(args, '--ref', null);
  const subPath = flagValue(args, '--path', null);
  const skill = flagValue(args, '--skill', null);
  const id = flagValue(args, '--id', null);
  const keep = args.flags['--keep'] === true || args.flags['--keep'] === 'true';
  const keepDir = flagValue(args, '--keep-dir', null);
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  const result = addSkill(root, source, {
    ref,
    path: subPath,
    skill,
    id,
    keep,
    keepDir: keepDir ? expandPath(keepDir) : null,
    yes,
    dryRun: args.flags['--dry-run']
  });
  const p = result.preview;
  out(`Add skill: ${p.id} — ${yes ? 'Applied' : 'Preview'}`);
  out(`  source: ${p.source.type}${p.source.url ? ` ${p.source.url}` : p.source.path ? ` ${p.source.path}` : ''}${p.source.ref ? ` ref=${p.source.ref}` : ''}${p.source.commit ? ` commit=${p.source.commit}` : ''}`);
  out(`  name: ${p.meta.name || p.id}`);
  out(`  description: ${p.meta.description || '(none)'}`);
  out(`  destination: ${p.destination}${p.keep ? ' (kept native; not vaulted)' : ''}`);
  out(`  audit (heuristic, not proof): ${p.audit.findings.length ? `${p.audit.summary.high} high, ${p.audit.summary.medium} medium, ${p.audit.summary.low} low` : 'no findings'}`);
  for (const f of p.audit.findings) {
    out(`    [${f.severity}] ${f.file}:${f.line} ${f.category} — ${f.message}`);
  }
  if (!yes || args.flags['--dry-run']) {
    out('Preview only. Re-run with --yes to install after reviewing audit findings.');
    return 0;
  }
  if (result.kept) out(`Kept native at: ${result.kept}`);
  else out(`Added to vault. Backup snapshot: ${result.snapshot}`);
  return 0;
}

function cmdUpdate(root, args) {
  const wantId = args._[1] || null;
  const checkOnly = Boolean(args.flags['--check']);
  const yes = Boolean(args.flags['--yes']) && !checkOnly && !args.flags['--dry-run'];
  const manifest = loadManifest(root);
  let ids;
  if (wantId) {
    if (!manifest.entries[wantId]) throw new Error(`Skill not in vault: ${wantId}`);
    ids = [wantId];
  } else {
    ids = Object.values(manifest.entries).filter((e) => e.source && e.source.type === 'git').map((e) => e.id).sort();
    if (!ids.length) {
      out('No git-sourced skills in the vault.');
      return 0;
    }
  }
  let changed = 0;
  for (const id of ids) {
    let result;
    try {
      result = updateSkill(root, id, { check: checkOnly, yes, id });
    } catch (err) {
      out(`${id}: error — ${err.message}`);
      continue;
    }
    if (result.status === 'pinned') {
      out(`${id}: pinned — ${result.message}`);
      continue;
    }
    out(`${id}: ${result.status} (${result.currentCommit || '?'} -> ${result.nextCommit || '?'})`);
    const lines = listChanged(result.diff || { added: [], changed: [], removed: [] });
    for (const l of lines) out(`  ${l}`);
    if (result.audit && result.audit.findings.length) {
      out(`  audit (heuristic, not proof): ${result.audit.summary.high} high, ${result.audit.summary.medium} medium, ${result.audit.summary.low} low`);
      for (const f of result.audit.findings) out(`    [${f.severity}] ${f.file}:${f.line} ${f.category} — ${f.message}`);
    }
    if (result.status === 'update-available') {
      changed += 1;
      if (!yes) out(`  preview only — re-run with --yes to apply update for ${id}`);
      else if (result.dryRun) out(`  not applied (${checkOnly ? '--check' : 'not confirmed'})`);
      else out(`  updated. Backup snapshot: ${result.snapshot}`);
    } else if (result.status === 'updated') {
      out(`  updated. Backup snapshot: ${result.snapshot}`);
    } else if (result.status === 'up-to-date') {
      out(`  up to date`);
    }
  }
  if (changed && !yes) out('No changes applied. Re-run with --yes after reviewing.');
  return 0;
}

function cmdToggle(root, args, enabled) {
  const id = args._[1];
  if (!id) throw new Error(`${enabled ? 'enable' : 'disable'} requires a skill id`);
  const manifest = loadManifest(root);
  if (!manifest.entries[id]) throw new Error(`Skill not in vault: ${id}`);
  const currently = !isDisabled(manifest, id);
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  out(`${enabled ? 'Enable' : 'Disable'} skill: ${id} (currently ${currently ? 'enabled' : 'disabled'})`);
  if (!yes) {
    out(`Preview only. Re-run with --yes to ${enabled ? 'enable' : 'disable'} ${id}.`);
    return 0;
  }
  withLock(root, () => {
    setEnabled(root, id, enabled);
    buildIndex(root);
  });
  out(`${enabled ? 'Enabled' : 'Disabled'} ${id}. Catalog and router updated.`);
  return 0;
}

function cmdRemove(root, args) {
  const id = args._[1];
  if (!id) throw new Error('remove requires a skill id');
  const purge = Boolean(args.flags['--purge']);
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  const confirmPurge = Boolean(args.flags['--confirm-purge']);
  const manifest = loadManifest(root);
  if (!manifest.entries[id]) throw new Error(`Skill not in vault: ${id}`);
  out(`Remove skill: ${id}${purge ? ' (PERMANENT PURGE)' : ' (backup + move to trash)'}`);
  if (purge && yes && !confirmPurge) {
    throw new Error('Permanent purge needs a second explicit confirmation: add --confirm-purge with --yes --purge');
  }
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
  out(`Removed ${result.id}. Backup snapshot: ${result.snapshot}`);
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
    if (!manifest.entries[wantId]) throw new Error(`Skill not in vault: ${wantId}`);
    ids = [wantId];
  } else {
    ids = Object.keys(manifest.entries).sort();
    if (!ids.length) {
      out('No vaulted skills to eject.');
      return 0;
    }
  }
  if (!yes) {
    out(`Eject — Preview`);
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
      out(`Ejected ${id} -> ${res.to} (${res.type || 'dir'}). Backup snapshot: ${res.snapshot}`);
    } catch (err) {
      out(`! ${id}: ${err.message}`);
    }
  }
  if (!ok) throw new Error('No skills were ejected.');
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

function cmdSearch(root, args) {
  const query = args._.slice(1).join(' ').trim() || flagValue(args, '--query', '');
  if (!query) throw new Error('search requires a query string');
  const limitRaw = flagValue(args, '--limit', '5');
  const limit = Math.max(1, Math.min(Number(limitRaw) || 5, 20));
  const results = searchVault(root, query, limit);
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
  const manifest = loadManifest(root);
  let ids;
  if (all) ids = Object.keys(manifest.entries).sort();
  else if (wantId) {
    if (!manifest.entries[wantId]) throw new Error(`Skill not in vault: ${wantId}`);
    ids = [wantId];
  } else {
    throw new Error('audit requires a skill id or --all');
  }
  const results = [];
  for (const id of ids) {
    const dir = path.join(vaultPaths(root).skills, id);
    results.push({ id, ...auditSkill(dir) });
  }
  if (args.flags['--json']) {
    out(JSON.stringify(results, null, 2));
    return 0;
  }
  out('Heuristic safety scan — not proof, and never a substitute for review.');
  let total = 0;
  for (const r of results) {
    total += r.findings.length;
    out(`${r.id}: ${r.findings.length ? `${r.summary.high} high, ${r.summary.medium} medium, ${r.summary.low} low` : 'no findings'}`);
    for (const f of r.findings) {
      out(`  [${f.severity}] ${f.category} ${f.file}${f.line ? `:${f.line}` : ''} — ${f.message}`);
    }
  }
  out(`Total findings: ${total} (heuristic; scripts were never executed and links were never followed).`);
  return 0;
}

function cmdDoctor(root, args) {
  const result = runDoctor(root);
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
  const report = buildReport(root);
  if (args.flags['--json']) out(JSON.stringify(report, null, 2));
  else process.stdout.write(formatReport(report));
  return 0;
}

function cmdRouter(root, args) {
  const sub = args._[1];
  if (sub !== 'model') throw new Error('Stage 1 router command: router model [provider/model] [--unset] [--yes]');
  const state = loadState(root);
  const model = args._[2] || flagValue(args, '--model', null);
  if (!model && !args.flags['--unset']) {
    out(`Router model: ${state.routerModel || 'inherits parent model'}`);
    return 0;
  }
  const next = args.flags['--unset'] ? null : model;
  const yes = Boolean(args.flags['--yes']) && !args.flags['--dry-run'];
  out(`Router model: ${state.routerModel || 'inherits parent model'} -> ${next || 'inherits parent model'}`);
  if (!yes) {
    out('Preview only. Re-run with --yes to update the router agent.');
    return 0;
  }
  withLock(root, () => setRouterModel(root, next));
  out(`Router model set to: ${next || 'inherits parent model'}.`);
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
      out(`Runtime install — Preview`);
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
      out(`Runtime remove — Preview`);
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
  const cmd = args._[0];
  if (!cmd || cmd === 'help' || args.flags['--help'] || args.flags['-h']) {
    process.stdout.write(HELP);
    return 0;
  }
  const ctx = { root, args };
  switch (cmd) {
    case 'setup': return cmdSetup(root, args);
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
    case 'search': return cmdSearch(root, args);
    case 'audit': return cmdAudit(root, args);
    case 'doctor': return cmdDoctor(root, args);
    case 'report': return cmdReport(root, args);
    case 'router': return cmdRouter(root, args);
    case 'runtime': return cmdRuntime(root, args);
    default:
      throw new Error(`Unknown command '${cmd}'. Run with --help for usage.`);
  }
}

function main(argv) {
  try {
    const code = run(argv);
    process.exitCode = code || 0;
  } catch (err) {
    fail(err && err.message ? err.message : String(err));
    process.exitCode = 1;
  }
}

module.exports = { run, main, HELP, cmdSetup, cmdSync, cmdHost, cmdList, cmdInspect, cmdAdd, cmdUpdate, cmdToggle, cmdRemove, cmdEject, cmdBackups, cmdRecover, cmdSearch, cmdAudit, cmdDoctor, cmdReport, cmdRouter, cmdRuntime, refreshEnabledHosts, refreshRuntimeIfFromPackage };
