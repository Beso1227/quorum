// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  getVaultRoot,
  ensureDir,
  exists,
  readJson,
  writeJson,
  sha256File,
  normalizeText,
  validateSkillId,
  copyTree,
  removePath,
  walkFiles,
  hashDirectory,
  movePath,
  isSymlink,
  log,
  warn
} = require('./util');
const { parseFrontmatter, extractHeadings } = require('./frontmatter');
const { globalSkillRoots } = require('./hosts');
const discover = require('./discover');

const SCHEMA = 1;
const RESERVED_IDS = new Set(['quorum', 'quorum-skill-manager', 'quorum-update']);

function vaultPaths(root) {
  const base = root || getVaultRoot();
  return {
    root: base,
    skills: path.join(base, 'skills'),
    index: path.join(base, 'index.json'),
    catalog: path.join(base, 'catalog.md'),
    manifest: path.join(base, 'manifest.json'),
    state: path.join(base, 'state.json'),
    locks: path.join(base, 'locks'),
    quarantine: path.join(base, 'quarantine'),
    backups: path.join(base, 'backups'),
    trash: path.join(base, 'trash'),
    journal: path.join(base, 'journal.json')
  };
}

function defaultManifest() {
  const now = new Date().toISOString();
  return {
    schema: SCHEMA,
    product: 'quorum-skills',
    version: 1,
    createdAt: now,
    updatedAt: now,
    entries: {},
    disabled: [],
    keep: [],
    quarantine: [],
    baseline: null
  };
}

function defaultState() {
  const now = new Date().toISOString();
  return {
    schema: SCHEMA,
    createdAt: now,
    updatedAt: now,
    autoDisabled: false,
    vaultMode: false,
    customRoots: [],
    nativeSources: {},
    hosts: {},
    runtimeVersion: null
  };
}

function isVaultMode(root) {
  const p = vaultPaths(root);
  const state = exists(p.state) ? readJson(p.state, null) : null;
  if (state && typeof state.vaultMode === 'boolean') return state.vaultMode;
  // Legacy pre-native-first installs had vaulted skills without a vaultMode flag.
  if (exists(p.manifest)) {
    const manifest = readJson(p.manifest, null);
    return Boolean(manifest && manifest.entries && Object.keys(manifest.entries).length);
  }
  return false;
}

function ensureVault(root) {
  const p = vaultPaths(root);
  for (const dir of [p.root, p.skills, p.locks, p.quarantine, p.backups, p.trash]) {
    ensureDir(dir);
  }
  return p;
}

function loadManifest(root) {
  const p = vaultPaths(root);
  if (!exists(p.manifest)) return defaultManifest();
  const m = JSON.parse(fs.readFileSync(p.manifest, 'utf8'));
  if (m.schema && m.schema > SCHEMA) {
    throw new Error(`Vault schema ${m.schema} is newer than supported schema ${SCHEMA}`);
  }
  const d = defaultManifest();
  return { ...d, ...m, entries: m.entries || {}, disabled: m.disabled || [], keep: m.keep || [], quarantine: m.quarantine || [] };
}

function saveManifest(root, manifest) {
  const p = ensureVault(root);
  manifest.updatedAt = new Date().toISOString();
  writeJson(p.manifest, manifest);
}

function loadState(root) {
  const p = vaultPaths(root);
  if (!exists(p.state)) return defaultState();
  const s = readJson(p.state, null);
  if (!s) return defaultState();
  if (s.schema && s.schema > SCHEMA) throw new Error(`State schema ${s.schema} is newer than supported schema ${SCHEMA}`);
  return { ...defaultState(), ...s, hosts: s.hosts || {} };
}

function saveState(root, state) {
  const p = ensureVault(root);
  state.updatedAt = new Date().toISOString();
  writeJson(p.state, state);
}

function acquireLock(root) {
  const p = ensureVault(root);
  const lock = path.join(p.locks, 'vault.lock');
  try {
    fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }), { flag: 'wx' });
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
    let stale = false;
    try {
      const info = readJson(lock, null);
      const age = info && info.at ? Date.now() - Date.parse(info.at) : Infinity;
      let pidAlive = null;
      if (info && Number.isInteger(info.pid) && info.pid > 0) {
        try { process.kill(info.pid, 0); pidAlive = true; }
        catch (err) { pidAlive = err && err.code === 'EPERM' ? true : false; }
      }
      stale = !info || !Number.isFinite(age) || age > 30 * 60 * 1000 || pidAlive === false;
    } catch (_) {
      stale = true;
    }
    if (!stale) throw new Error(`Vault is locked by another operation: ${lock}`);
    removePath(lock);
    fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }), { flag: 'wx' });
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    try { fs.unlinkSync(lock); } catch (_) { /* ignore */ }
  };
}

function withLock(root, fn) {
  const release = acquireLock(root);
  let result;
  try {
    result = fn();
  } catch (err) {
    release();
    throw err;
  }
  if (result && typeof result.then === 'function') {
    return result.then(
      (value) => { release(); return value; },
      (err) => { release(); throw err; }
    );
  }
  release();
  return result;
}

function readJournal(root) {
  return readJson(vaultPaths(root).journal, null);
}

function writeJournal(root, op) {
  writeJson(vaultPaths(root).journal, { schema: 1, ops: [op] });
}

function clearJournal(root) {
  try { fs.unlinkSync(vaultPaths(root).journal); } catch (_) { /* ignore */ }
}

function recoverJournal(root) {
  const journal = readJournal(root);
  if (!journal || !Array.isArray(journal.ops) || !journal.ops.length) return [];
  const manifest = loadManifest(root);
  const recovered = [];
  for (const op of journal.ops.reverse()) {
    if (!op || !op.source || !op.dest) continue;
    if (op.id && manifest.entries[op.id] && manifest.entries[op.id].origin && manifest.entries[op.id].origin.path === op.source) {
      continue; // committed before crash
    }
    try {
      if (op.kind === 'adopt-symlink') {
        if (exists(op.dest)) removePath(op.dest);
        if (!exists(op.source) && op.linkText) {
          ensureDir(path.dirname(op.source));
          fs.symlinkSync(op.linkText, op.source, op.linkType || 'dir');
          recovered.push(`restored symlink ${op.source}`);
        }
      } else if (op.kind === 'adopt-flat') {
        if (exists(path.join(op.dest, 'SKILL.md')) && !exists(op.source)) {
          ensureDir(path.dirname(op.source));
          movePath(path.join(op.dest, 'SKILL.md'), op.source);
          removePath(op.dest);
          recovered.push(`restored flat skill ${op.source}`);
        } else if (exists(op.source) && exists(op.dest)) {
          removePath(op.dest);
        }
      } else if (op.kind === 'adopt') {
        if (exists(op.dest) && !exists(op.source)) {
          ensureDir(path.dirname(op.source));
          movePath(op.dest, op.source);
          recovered.push(`restored ${op.source}`);
        } else if (exists(op.dest) && exists(op.source)) {
          removePath(op.dest);
        }
      }
    } catch (err) {
      warn(`journal recovery for ${op.id || op.source} failed: ${err.message}`);
    }
  }
  clearJournal(root);
  return recovered;
}

function readSkillMetadata(entryPath, isFlat) {
  const skillFile = isFlat ? entryPath : path.join(entryPath, 'SKILL.md');
  let text = '';
  try { text = fs.readFileSync(skillFile, 'utf8'); } catch (_) { text = ''; }
  const parsed = parseFrontmatter(text);
  const description = normalizeText(parsed.data.description || '');
  const name = normalizeText(parsed.data.name || '');
  return {
    name: name || null,
    description,
    headings: extractHeadings(parsed.body),
    rawDescription: parsed.data.description || '',
    hasFrontmatter: parsed.hasFrontmatter
  };
}

function skillSize(dir) {
  return walkFiles(dir).reduce((sum, e) => sum + (e.size || 0), 0);
}

function listScanRoots(extraRoots) {
  const roots = globalSkillRoots().map((r) => ({ ...r, flat: true }));
  for (const extra of extraRoots || []) {
    roots.push({ path: path.resolve(extra), host: 'custom', flat: true });
  }
  const seen = new Set();
  const out = [];
  for (const r of roots) {
    let canon;
    try { canon = fs.realpathSync(r.path); } catch (_) { canon = path.resolve(r.path); }
    const key = process.platform === 'win32' ? canon.toLowerCase() : canon;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

function scanCandidates(options) {
  const opts = options || {};
  const roots = opts.roots ? opts.roots.map((r) => ({ path: path.resolve(r), host: 'custom', flat: true })) : listScanRoots();
  const candidates = [];
  const skipped = [];
  for (const root of roots) {
    if (!exists(root.path)) continue;
    let stat;
    try { stat = fs.statSync(root.path); } catch (_) { continue; }
    if (!stat.isDirectory()) continue;
    let entries = [];
    try { entries = fs.readdirSync(root.path, { withFileTypes: true }); } catch (_) { continue; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const name = entry.name;
      if (name.startsWith('.')) continue;
      if (name === 'node_modules') continue;
      const full = path.join(root.path, name);
      let id;
      let type;
      let skillFile;
      if (entry.isDirectory() || (entry.isSymbolicLink() && isDirectoryTarget(full))) {
        if (!exists(path.join(full, 'SKILL.md'))) continue;
        id = name;
        type = 'dir';
        skillFile = path.join(full, 'SKILL.md');
      } else if (entry.isFile() && /\.md$/i.test(name) && name.toLowerCase() !== 'readme.md') {
        id = name.replace(/\.md$/i, '');
        type = 'flat';
        skillFile = full;
      } else {
        continue;
      }
      const invalid = validateSkillId(id);
      if (invalid) {
        skipped.push({ id, source: full, reason: invalid });
        continue;
      }
      if (RESERVED_IDS.has(id.toLowerCase())) {
        skipped.push({ id, source: full, reason: 'reserved Quorum entry' });
        continue;
      }
      if (entry.isSymbolicLink() && type === 'flat') {
        skipped.push({ id, source: full, reason: 'flat symlink skills are not supported' });
        continue;
      }
      candidates.push({ id, name, type, source: full, skillFile, root: root.path, host: root.host, symlink: isSymlink(full) });
    }
  }
  return { candidates, skipped };
}

function isDirectoryTarget(p) {
  try { return fs.statSync(p).isDirectory(); } catch (_) { return false; }
}

function relayError(list, message) {
  list.push(message);
}

function scanAndAdopt(root, options) {
  const opts = options || {};
  const p = vaultPaths(root);
  const dryRun = Boolean(opts.dryRun);
  if (!dryRun) ensureVault(root);
  const manifest = loadManifest(root);
  const keep = (opts.keep || manifest.keep || []).map((x) => String(x).toLowerCase());
  const report = {
    dryRun,
    candidates: 0,
    adopted: [],
    quarantined: [],
    skipped: [],
    kept: [],
    conflicts: [],
    warnings: []
  };
  if (!dryRun) {
    const recovered = recoverJournal(root);
    for (const r of recovered) report.warnings.push(`journal recovery: ${r}`);
  }
  const scan = opts.roots
    ? scanCandidates({ roots: opts.roots })
    : scanCandidates();
  report.skipped.push(...scan.skipped);
  const plannedIds = new Set();
  const seenLower = new Map();
  for (const c of scan.candidates) {
    report.candidates += 1;
    if (keep.includes(c.id.toLowerCase()) || RESERVED_IDS.has(c.id.toLowerCase())) {
      report.kept.push(c.id);
      continue;
    }
    const lower = c.id.toLowerCase();
    if (seenLower.has(lower) && seenLower.get(lower) !== c.id) {
      report.skipped.push({ id: c.id, source: c.source, reason: `case-insensitive collision with ${seenLower.get(lower)}` });
      continue;
    }
    seenLower.set(lower, c.id);

    let existing = manifest.entries[c.id] || null;
    const vaultDest = path.join(p.skills, c.id);
    if (!existing && exists(vaultDest)) {
      report.conflicts.push({ id: c.id, source: c.source, reason: 'vault folder exists without a manifest entry' });
      report.skipped.push({ id: c.id, source: c.source, reason: 'unmanaged folder already exists in vault' });
      continue;
    }
    if (existing) {
      let existingHash = existing.hash;
      try { existingHash = hashDirectory(vaultDest); } catch (_) { /* keep recorded */ }
      let incomingHash;
      try { incomingHash = c.type === 'flat' ? sha256File(c.source) : hashDirectory(c.source); } catch (err) {
        report.skipped.push({ id: c.id, source: c.source, reason: `unreadable: ${err.message}` });
        continue;
      }
      const meta = readSkillMetadata(c.source, c.type === 'flat');
      if (incomingHash === existingHash) {
        if (dryRun) {
          report.quarantined.push({ id: c.id, source: c.source, reason: 'duplicate of vault entry' });
        } else {
          const q = quarantineCandidate(root, manifest, c, 'duplicate of vault entry');
          report.quarantined.push(q);
        }
      } else {
        if (dryRun) {
          report.quarantined.push({ id: c.id, source: c.source, reason: 'differs from vault entry' });
        } else {
          const q = quarantineCandidate(root, manifest, c, 'differs from vault entry');
          report.quarantined.push(q);
        }
        report.conflicts.push({ id: c.id, source: c.source, reason: meta.description ? 'changed copy' : 'changed copy (no description)' });
      }
      continue;
    }
    if (plannedIds.has(lower)) {
      report.skipped.push({ id: c.id, source: c.source, reason: 'duplicate id in scan' });
      continue;
    }
    plannedIds.add(lower);

    let meta;
    let hash;
    let size;
    try {
      meta = readSkillMetadata(c.source, c.type === 'flat');
      hash = c.type === 'flat' ? sha256File(c.source) : hashDirectory(c.source);
      size = c.type === 'flat' ? fs.statSync(c.source).size : skillSize(c.source);
    } catch (err) {
      report.skipped.push({ id: c.id, source: c.source, reason: `unreadable skill: ${err.message}` });
      continue;
    }
    if (dryRun) {
      report.adopted.push({ id: c.id, source: c.source, type: c.type, description: meta.description });
      continue;
    }
    try {
      let origin;
      if (c.type === 'flat') {
        origin = { path: c.source, root: c.root, host: c.host, type: 'flat' };
        const op = { kind: 'adopt-flat', id: c.id, source: c.source, dest: vaultDest };
        writeJournal(root, op);
        ensureDir(vaultDest);
        movePath(c.source, path.join(vaultDest, 'SKILL.md'));
      } else if (c.symlink) {
        const linkText = fs.readlinkSync(c.source);
        const target = fs.realpathSync(c.source);
        origin = { path: c.source, root: c.root, host: c.host, type: 'dir', symlink: { text: linkText, target } };
        const linkType = process.platform === 'win32' ? 'junction' : 'dir';
        const op = { kind: 'adopt-symlink', id: c.id, source: c.source, dest: vaultDest, linkText, linkType };
        writeJournal(root, op);
        fs.symlinkSync(process.platform === 'win32' ? target : target, vaultDest, linkType);
        fs.unlinkSync(c.source);
      } else {
        origin = { path: c.source, root: c.root, host: c.host, type: 'dir' };
        const op = { kind: 'adopt', id: c.id, source: c.source, dest: vaultDest };
        writeJournal(root, op);
        movePath(c.source, vaultDest);
      }
      const now = new Date().toISOString();
      manifest.entries[c.id] = {
        id: c.id,
        name: meta.name || c.id,
        description: meta.description,
        headings: meta.headings,
        path: `skills/${c.id}/SKILL.md`,
        hash,
        size,
        addedAt: now,
        updatedAt: now,
        enabled: true,
        origin,
        source: { type: 'adopted', host: c.host }
      };
      saveManifest(root, manifest);
      clearJournal(root);
      report.adopted.push({ id: c.id, source: c.source, type: c.type, description: meta.description });
    } catch (err) {
      relayError(report.warnings, `adopt ${c.id}: ${err.message}`);
      try { recoverJournal(root); } catch (_) { /* ignore */ }
    }
  }
  if (!dryRun) saveManifest(root, manifest);
  return { report, manifest };
}

function quarantineCandidate(root, manifest, candidate, reason) {
  const p = vaultPaths(root);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const folder = `${stamp}-${crypto.randomBytes(3).toString('hex')}`;
  const qDir = path.join(p.quarantine, folder);
  ensureDir(qDir);
  const flat = candidate.type === 'flat';
  const dest = flat ? path.join(qDir, `${candidate.id}.md`) : path.join(qDir, candidate.id);
  let hash = null;
  try { hash = flat ? sha256File(candidate.source) : hashDirectory(candidate.source); } catch (_) { /* ignore */ }
  movePath(candidate.source, dest);
  const record = {
    id: candidate.id,
    path: `quarantine/${folder}/${flat ? `${candidate.id}.md` : candidate.id}`,
    origin: {
      path: candidate.source,
      root: candidate.root,
      host: candidate.host,
      type: flat ? 'flat' : 'dir',
      symlink: candidate.symlink ? { text: fs.readlinkSync(dest), target: fs.realpathSync(dest) } : undefined
    },
    reason,
    hash,
    at: new Date().toISOString()
  };
  manifest.quarantine.push(record);
  return record;
}

function acceptIncoming(root, id, options) {
  const opts = options || {};
  const p = ensureVault(root);
  const manifest = loadManifest(root);
  const matches = manifest.quarantine.filter((q) => q.id === id);
  if (!matches.length) throw new Error(`No quarantined incoming copy for ${id}`);
  const record = matches[matches.length - 1];
  const src = path.join(root, record.path.split('/').join(path.sep));
  if (!exists(src)) throw new Error(`Quarantined copy is missing: ${src}`);
  if (!opts.dryRun) {
    const { createSnapshot } = require('./backup');
    createSnapshot(root, `accept-${id}`);
  }
  const dest = path.join(p.skills, id);
  const flat = record.origin && record.origin.type === 'flat';
  const meta = readSkillMetadata(src, flat);
  const hash = flat ? sha256File(src) : hashDirectory(src);
  const size = flat ? fs.statSync(src).size : skillSize(src);
  let origin = record.origin || { path: null, type: 'dir' };
  if (flat) {
    origin = { ...origin, type: 'flat' };
  }
  if (opts.dryRun) {
    return { dryRun: true, id, from: record.path, replaces: Boolean(manifest.entries[id]), origin };
  }
  if (manifest.entries[id] || exists(dest)) removePath(dest);
  ensureDir(p.skills);
  if (flat) {
    ensureDir(dest);
    movePath(src, path.join(dest, 'SKILL.md'));
  } else if (isSymlink(src)) {
    const target = fs.realpathSync(src);
    const linkText = fs.readlinkSync(src);
    origin = { ...origin, type: 'dir', symlink: { text: linkText, target } };
    fs.symlinkSync(target, dest, process.platform === 'win32' ? 'junction' : 'dir');
    removePath(src);
  } else {
    movePath(src, dest);
  }
  const now = new Date().toISOString();
  const previous = manifest.entries[id];
  manifest.entries[id] = {
    id,
    name: meta.name || id,
    description: meta.description,
    headings: meta.headings,
    path: `skills/${id}/SKILL.md`,
    hash,
    size,
    addedAt: previous && previous.addedAt ? previous.addedAt : now,
    updatedAt: now,
    enabled: previous ? previous.enabled !== false : true,
    origin,
    source: previous ? previous.source : { type: 'adopted' }
  };
  manifest.quarantine = manifest.quarantine.filter((q) => q !== record);
  saveManifest(root, manifest);
  const qDir = path.dirname(src);
  try {
    if (!fs.readdirSync(qDir).length) fs.rmdirSync(qDir);
  } catch (_) { /* ignore */ }
  return manifest.entries[id];
}

function setEnabled(root, id, enabled) {
  const manifest = loadManifest(root);
  if (!manifest.entries[id]) throw new Error(`Skill not in vault: ${id}`);
  const set = new Set(manifest.disabled.map((x) => x.toLowerCase()));
  if (enabled) set.delete(id.toLowerCase());
  else set.add(id.toLowerCase());
  manifest.disabled = [...set];
  manifest.entries[id].enabled = Boolean(enabled);
  saveManifest(root, manifest);
}

function isDisabled(manifest, id) {
  return (manifest.disabled || []).some((x) => x.toLowerCase() === id.toLowerCase()) || manifest.entries[id]?.enabled === false;
}

function createTrash(root, id) {
  const p = ensureVault(root);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  return path.join(p.trash, `${stamp}-${crypto.randomBytes(3).toString('hex')}-${id}`);
}

function removeSkill(root, id, options) {
  const opts = options || {};
  const p = ensureVault(root);
  const manifest = loadManifest(root);
  if (!manifest.entries[id]) throw new Error(`Skill not in vault: ${id}`);
  const src = path.join(p.skills, id);
  if (opts.dryRun) return { dryRun: true, id, purge: Boolean(opts.purge), source: src };
  const { createSnapshot } = require('./backup');
  const snapshot = createSnapshot(root, `remove-${id}`);
  let trashPath = null;
  if (opts.purge) {
    removePath(src);
    for (const dir of fs.existsSync(p.trash) ? fs.readdirSync(p.trash) : []) {
      if (dir.endsWith(`-${id}`)) removePath(path.join(p.trash, dir));
    }
  } else {
    trashPath = createTrash(root, id);
    if (exists(src)) movePath(src, trashPath);
  }
  delete manifest.entries[id];
  manifest.disabled = (manifest.disabled || []).filter((x) => x.toLowerCase() !== id.toLowerCase());
  saveManifest(root, manifest);
  return { id, trash: trashPath, purge: Boolean(opts.purge), snapshot };
}

function ejectSkill(root, id, options) {
  const opts = options || {};
  const p = ensureVault(root);
  const manifest = loadManifest(root);
  const entry = manifest.entries[id];
  if (!entry) throw new Error(`Skill not in vault: ${id}`);
  const origin = entry.origin || {};
  if (!origin.path) throw new Error(`Skill ${id} has no recorded origin path`);
  if (exists(origin.path)) throw new Error(`Origin path already exists for ${id}: ${origin.path}`);
  if (opts.dryRun) return { dryRun: true, id, to: origin.path, type: origin.type };
  const { createSnapshot } = require('./backup');
  const snapshot = createSnapshot(root, `eject-${id}`);
  const src = path.join(p.skills, id);
  ensureDir(path.dirname(origin.path));
  if (origin.type === 'flat') {
    movePath(path.join(src, 'SKILL.md'), origin.path);
    removePath(src);
  } else if (origin.symlink) {
    removePath(src);
    fs.symlinkSync(origin.symlink.text, origin.path, process.platform === 'win32' ? 'junction' : 'dir');
  } else {
    movePath(src, origin.path);
  }
  delete manifest.entries[id];
  manifest.disabled = (manifest.disabled || []).filter((x) => x.toLowerCase() !== id.toLowerCase());
  saveManifest(root, manifest);
  return { id, to: origin.path, type: origin.type, snapshot };
}

function inspectEntry(root, id) {
  const p = vaultPaths(root);
  const manifest = loadManifest(root);
  const entry = manifest.entries[id];
  if (!entry) return null;
  const dir = path.join(p.skills, id);
  const files = exists(dir) ? walkFiles(dir) : [];
  return {
    entry,
    enabled: !isDisabled(manifest, id),
    files,
    path: dir,
    skillFile: path.join(dir, 'SKILL.md'),
    quarantined: manifest.quarantine.filter((q) => q.id === id)
  };
}

function listNativeDiscovered(options) {
  const scan = discover.scanSkills(options || {});
  return scan.skills
    .filter((s) => !s.disabled)
    .map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      host: s.host,
      scope: s.scope,
      root: s.root,
      path: s.path,
      skillFile: s.skillFile,
      type: s.type,
      reserved: s.reserved,
      health: s.health,
      duplicate: Boolean(s.duplicate)
    }))
    .sort((a, b) => a.id.localeCompare(b.id) || a.path.localeCompare(b.path));
}

function listInventory(root, options) {
  const manifest = loadManifest(root);
  const vaultIds = new Set(Object.keys(manifest.entries));
  const keep = new Set((manifest.keep || []).map((x) => x.toLowerCase()));
  const scan = discover.scanSkills(options || {});
  const discovered = scan.skills.filter((e) => !vaultIds.has(e.id));
  return {
    manifest,
    vault: Object.values(manifest.entries).map((e) => ({ ...e, enabled: !isDisabled(manifest, e.id) })).sort((a, b) => a.id.localeCompare(b.id)),
    quarantined: manifest.quarantine || [],
    nativeKeep: [...new Set([...(manifest.keep || []), ...keep])].filter((id) => !vaultIds.has(id)).sort(),
    native: discovered,
    nativeDiscovered: discovered.filter((s) => !s.disabled),
    nativeDisabled: discovered.filter((s) => s.disabled),
    duplicates: scan.duplicates,
    roots: discover.summarizeRoots(scan),
    skipped: scan.skipped
  };
}

module.exports = {
  SCHEMA,
  RESERVED_IDS,
  vaultPaths,
  defaultManifest,
  defaultState,
  ensureVault,
  loadManifest,
  saveManifest,
  loadState,
  saveState,
  acquireLock,
  withLock,
  recoverJournal,
  readSkillMetadata,
  skillSize,
  listScanRoots,
  scanCandidates,
  scanAndAdopt,
  listNativeDiscovered,
  isVaultMode,
  acceptIncoming,
  setEnabled,
  isDisabled,
  removeSkill,
  ejectSkill,
  inspectEntry,
  listInventory
};
