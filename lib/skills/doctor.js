// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const {
  exists,
  readJson,
  walkFiles,
  hashDirectory,
  validateSkillId,
  getHome,
  getVaultRoot
} = require('./util');
const {
  vaultPaths,
  loadManifest,
  loadState
} = require('./vault');
const { hostStatus } = require('./opencode');
const discover = require('./discover');

function issue(level, code, message, detail) {
  return { level, code, message, detail: detail || null };
}

function isInside(parent, child) {
  const p = process.platform === 'win32' ? parent.toLowerCase() : parent;
  const c = process.platform === 'win32' ? child.toLowerCase() : child;
  return c === p || c.startsWith(p + path.sep);
}

function realOrResolved(p) {
  try { return fs.realpathSync(p); } catch (_) { return path.resolve(p); }
}

function lockState(p) {
  const file = path.join(p.locks, 'vault.lock');
  if (!exists(file)) return null;
  const info = readJson(file, null);
  const age = info && info.at ? Date.now() - Date.parse(info.at) : Infinity;
  return { file, info, age, stale: !info || !Number.isFinite(age) || age > 30 * 60 * 1000 };
}

function runDoctor(root, options) {
  const p = vaultPaths(root);
  const issues = [];
  const checks = [];
  const pass = (code, message) => checks.push({ code, status: 'ok', message });
  const fail = (code, message, detail) => issues.push(issue('error', code, message, detail));
  const warn = (code, message, detail) => issues.push(issue('warn', code, message, detail));
  const scan = discover.scanSkills(options || {});

  // Schema version checks
  let manifest = null;
  let state = null;
  try {
    manifest = loadManifest(root);
    pass('schema.manifest', `manifest schema ${manifest.schema || 1} is supported`);
  } catch (err) {
    fail('schema.manifest', err.message);
  }
  try {
    state = loadState(root);
    pass('schema.state', `state schema ${state.schema || 1} is supported`);
  } catch (err) {
    fail('schema.state', err.message);
  }

  if (!manifest) {
    return { ok: false, issues, checks, vault: p.root };
  }

  // Lock state
  const lock = lockState(p);
  if (!lock) {
    pass('lock', 'no vault lock present');
  } else if (lock.stale) {
    warn('lock.stale', `stale vault lock (${lock.file}); next mutating command will recover it`);
  } else {
    warn('lock.active', `vault is currently locked by pid ${lock.info && lock.info.pid}`);
  }

  // Journal leftover
  const journal = readJson(p.journal, null);
  if (journal && Array.isArray(journal.ops) && journal.ops.length) {
    warn('journal.pending', `unfinished adoption journal with ${journal.ops.length} operation(s); run a mutating command or sync --yes to recover`);
  } else {
    pass('journal', 'no unfinished journal');
  }

  // Index and catalog freshness
  const ids = Object.keys(manifest.entries || {}).sort();
  let index = null;
  try {
    index = exists(p.index) ? JSON.parse(fs.readFileSync(p.index, 'utf8')) : null;
  } catch (err) {
    fail('index.parse', `index.json is not valid JSON: ${err.message}`);
  }
  if (!index) {
    warn('index.missing', 'index.json is missing; run setup/sync --yes');
  } else {
    const byId = new Map((index.entries || []).map((e) => [e.id, e]));
    for (const id of ids) {
      const e = byId.get(id);
      if (!e) {
        warn('index.stale', `skill ${id} is in the manifest but missing from index.json`);
        continue;
      }
      let hash = null;
      try { hash = hashDirectory(path.join(p.skills, id)); } catch (_) { hash = null; }
      if (hash && e.hash !== hash) {
        warn('index.stale', `index hash for ${id} is stale`);
      }
    }
    if (ids.length && !(index.entries || []).length) {
      warn('index.stale', 'index.json contains no entries while manifest has entries');
    } else {
      pass('index', 'index entries match vault manifest');
    }
  }
  if (!exists(p.catalog)) {
    warn('catalog.missing', 'catalog.md is missing; run setup/sync --yes');
  } else {
    pass('catalog', 'catalog.md present');
  }

  // Unsafe IDs and case collisions
  const seen = new Map();
  for (const id of ids) {
    const bad = validateSkillId(id);
    if (bad) fail('id.invalid', `unsafe skill id '${id}': ${bad}`);
    const lower = id.toLowerCase();
    if (seen.has(lower) && seen.get(lower) !== id) {
      fail('id.case-collision', `case-insensitive collision: ${seen.get(lower)} / ${id}`);
    }
    seen.set(lower, id);
  }

  // Vault entries: folder present, hash matches, no symlink escape
  const vaultSkills = p.skills;
  const skillDirs = exists(vaultSkills) ? fs.readdirSync(vaultSkills, { withFileTypes: true }) : [];
  for (const d of skillDirs) {
    if (!manifest.entries[d.name]) {
      warn('vault.unmanaged', `folder in vault has no manifest entry: ${d.name}`);
    }
  }
  for (const id of ids) {
    const dir = path.join(vaultSkills, id);
    if (!exists(dir)) {
      fail('vault.missing', `vault folder is missing for ${id}`);
      continue;
    }
    if (!exists(path.join(dir, 'SKILL.md'))) {
      fail('vault.no-skill', `SKILL.md is missing for ${id}`);
    }
    let hash = null;
    try { hash = hashDirectory(dir); } catch (err) {
      fail('vault.unreadable', `cannot hash ${id}: ${err.message}`);
    }
    if (hash && manifest.entries[id].hash && hash !== manifest.entries[id].hash) {
      warn('vault.modified', `vault copy of ${id} differs from its recorded hash`);
    }
    const rootReal = realOrResolved(dir);
    for (const entry of walkFiles(dir)) {
      if (entry.type !== 'symlink') continue;
      const full = path.join(dir, entry.path);
      let target;
      try { target = fs.existsSync(full) ? fs.realpathSync(full) : path.resolve(path.dirname(full), entry.target || ''); } catch (_) { target = path.resolve(path.dirname(full), entry.target || ''); }
      if (!isInside(rootReal, target)) {
        fail('vault.symlink-escape', `${id}: symlink ${entry.path} points outside the skill folder`);
      }
    }
  }

  // Vault must live outside host skill scan roots
  const vaultReal = realOrResolved(p.root);
  let overlap = false;
  for (const rootInfo of scan.roots) {
    if (!exists(rootInfo.path)) continue;
    const scanReal = realOrResolved(rootInfo.path);
    if (isInside(scanReal, vaultReal) || isInside(vaultReal, scanReal)) {
      overlap = true;
      fail('vault.inside-scan-root', `vault overlaps host skill scan root ${rootInfo.path}`);
    }
  }
  if (!overlap) pass('vault.location', `vault root ${p.root} is outside host scan roots`);

  // Native/local/global/custom skill discovery health
  const existingRoots = scan.roots.filter((r) => r.exists);
  for (const rootInfo of scan.roots) {
    if (rootInfo.custom && !rootInfo.exists) {
      warn('roots.missing', `custom skill root does not exist: ${rootInfo.path}`);
    }
  }
  pass('roots', `${existingRoots.length}/${scan.roots.length} skill roots exist; ${scan.skills.length} skill(s) discovered`);
  const byScope = { global: 0, project: 0, custom: 0 };
  for (const s of scan.skills) {
    if (byScope[s.scope] !== undefined) byScope[s.scope] += 1;
  }
  const disabledCount = scan.skills.filter((s) => s.disabled).length;
  pass('skills.discovered', `global ${byScope.global}, project ${byScope.project}, custom ${byScope.custom}; ${disabledCount} disabled`);
  for (const dup of scan.duplicates) {
    warn('skills.duplicate', `duplicate skill id '${dup.id}' appears in ${dup.entries.length} locations`, dup.paths.join(', '));
  }
  if (!scan.duplicates.length) pass('skills.duplicates', 'no duplicate skill ids across roots');
  const unhealthy = scan.skills.filter((s) => !s.health.ok);
  for (const s of unhealthy) {
    const why = s.health.errors.map((e) => e.message).join('; ');
    warn('skills.unhealthy', `skill '${s.id}' failed validation: ${why}`, s.path);
  }
  if (!unhealthy.length) pass('skills.health', 'all discovered skills have valid frontmatter metadata');
  for (const sk of scan.skipped) {
    warn('skills.skipped', `skipped entry '${sk.id || '?'}': ${sk.reason}`, sk.source);
  }

  // Host bundles: owned files, markers, hashes, rule blocks
  const hosts = hostStatus(root);
  for (const host of hosts) {
    if (!host.installed) continue;
    if (host.id === 'opencode') {
      for (const key of Object.keys(host.files || {})) {
        const f = host.files[key];
        if (f.state === 'missing') {
          warn('host.missing-file', `OpenCode ${key} file is missing: ${f.path}`);
        } else if (!f.owned) {
          fail('host.unrelated', `OpenCode ${key} file lacks the Quorum ownership marker: ${f.path}`);
        } else {
          pass(`host.${key}`, `OpenCode ${key} file is owned`);
        }
      }
    }
    if (host.id === 'generic') {
      const files = host.files || {};
      for (const key of Object.keys(files)) {
        if (key === 'instructionsFile') {
          const rec = files[key];
          if (!rec || !rec.path || !exists(rec.path)) {
            warn('host.missing-file', `generic instructions file is missing: ${rec && rec.path}`);
            continue;
          }
          const text = fs.readFileSync(rec.path, 'utf8');
          const begin = text.indexOf('<!-- quorum-skill-manager:begin -->');
          const end = text.indexOf('<!-- quorum-skill-manager:end -->');
          if ((begin === -1) !== (end === -1) || (begin !== -1 && end < begin)) {
            fail('host.rule-block', `damaged Quorum marker block in ${rec.path}`);
          } else if (begin === -1) {
            fail('host.rule-block', `Quorum marker block missing from ${rec.path}`);
          } else {
            pass('host.instructions', `managed block present in ${rec.path}`);
          }
        } else {
          const rec = files[key];
          if (!rec || !rec.path) continue;
          if (!exists(rec.path)) {
            warn('host.missing-file', `generic ${key} file is missing: ${rec.path}`);
          } else {
            pass(`host.${key}`, `generic ${key} file present`);
          }
        }
      }
    }
  }

  // Quarantine sanity
  for (const q of manifest.quarantine || []) {
    const qPath = path.join(p.root, q.path.split('/').join(path.sep));
    if (!exists(qPath)) {
      warn('quarantine.missing', `quarantined copy is missing: ${q.path}`);
    }
  }

  // Git availability (only needed for git-sourced skills)
  const git = spawnSync('git', ['--version'], { encoding: 'utf8', timeout: 10000 });
  const hasGit = !git.error && git.status === 0;
  const gitEntries = ids.filter((id) => manifest.entries[id].source && manifest.entries[id].source.type === 'git');
  if (hasGit) {
    pass('git', String(git.stdout || '').trim());
  } else if (gitEntries.length) {
    warn('git.missing', `git is not available; ${gitEntries.length} git-sourced skill(s) cannot update`);
  } else {
    pass('git', 'git not found (not required for vaulted local skills)');
  }

  // Kept native skills should not also be vaulted
  for (const id of manifest.keep || []) {
    if (manifest.entries[id]) {
      warn('keep.vaulted', `skill ${id} is both vaulted and listed as native keep`);
    }
  }

  const errors = issues.filter((i) => i.level === 'error');
  return {
    ok: errors.length === 0,
    issues,
    checks,
    vault: p.root,
    discovered: {
      total: scan.skills.length,
      enabled: scan.skills.filter((s) => !s.disabled).length,
      disabled: disabledCount,
      global: byScope.global,
      project: byScope.project,
      custom: byScope.custom,
      duplicates: scan.duplicates.length,
      unhealthy: unhealthy.length,
      skipped: scan.skipped.length,
      roots: discover.summarizeRoots(scan)
    }
  };
}

module.exports = { runDoctor, isInside, realOrResolved };
