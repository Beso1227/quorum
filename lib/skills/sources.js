// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const {
  ensureDir,
  exists,
  copyTree,
  removePath,
  walkFiles,
  hashDirectory,
  sha256File,
  validateSkillId,
  normalizeText,
  getHome
} = require('./util');
const { readSkillMetadata, RESERVED_IDS, loadManifest, saveManifest, loadState, saveState, vaultPaths, ensureVault, skillSize } = require('./vault');
const { auditSkill } = require('./audit');
const { buildIndex } = require('./catalog');

function tempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), `quorum-skills-${prefix}-`));
}

function isGitUrl(source) {
  return /^(https?:\/\/|git@|ssh:\/\/|git:\/\/|file:\/\/)/i.test(source) || /\.git(#.*)?$/i.test(source);
}

function runGit(args, cwd) {
  const res = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 120000 });
  if (res.error) {
    const err = new Error(`git is required for git sources: ${res.error.message}`);
    err.code = 'GIT_MISSING';
    throw err;
  }
  if (res.status !== 0) {
    throw new Error(`git ${args[0]} failed: ${normalizeText(res.stderr || res.stdout || `exit ${res.status}`).slice(0, 400)}`);
  }
  return String(res.stdout || '').trim();
}

function findSkillDir(base, opts) {
  const flags = opts || {};
  if (flags.path) {
    const candidate = path.resolve(base, flags.path);
    const baseReal = fs.realpathSync(base);
    const candReal = fs.existsSync(candidate) ? fs.realpathSync(candidate) : candidate;
    if (candReal !== baseReal && !candReal.startsWith(baseReal + path.sep)) {
      throw new Error('--path escapes the source directory');
    }
    if (!exists(candidate)) throw new Error(`--path does not exist: ${flags.path}`);
    if (fs.statSync(candidate).isDirectory()) {
      if (exists(path.join(candidate, 'SKILL.md'))) return { dir: candidate, flatFile: null, id: path.basename(candidate) };
      throw new Error(`No SKILL.md at --path ${flags.path}`);
    }
    if (/\.md$/i.test(candidate)) return { dir: null, flatFile: candidate, id: path.basename(candidate).replace(/\.md$/i, '') };
    throw new Error(`--path is not a skill directory or Markdown file: ${flags.path}`);
  }
  if (!fs.statSync(base).isDirectory()) {
    if (/\.md$/i.test(base)) return { dir: null, flatFile: base, id: path.basename(base).replace(/\.md$/i, '') };
    throw new Error(`Source is not a skill directory or Markdown file: ${base}`);
  }
  if (exists(path.join(base, 'SKILL.md'))) return { dir: base, flatFile: null, id: path.basename(base) };
  const subs = fs.readdirSync(base, { withFileTypes: true })
    .filter((e) => (e.isDirectory() || (e.isSymbolicLink() && fs.existsSync(path.join(base, e.name)) && fs.statSync(path.join(base, e.name)).isDirectory())))
    .map((e) => e.name)
    .filter((name) => !name.startsWith('.') && name !== 'node_modules' && exists(path.join(base, name, 'SKILL.md')))
    .sort();
  if (!subs.length) throw new Error(`No SKILL.md found in ${base}`);
  if (subs.length === 1) return { dir: path.join(base, subs[0]), flatFile: null, id: subs[0] };
  if (flags.skill) {
    const match = subs.find((s) => s === flags.skill || s.toLowerCase() === String(flags.skill).toLowerCase());
    if (match) return { dir: path.join(base, match), flatFile: null, id: match };
    throw new Error(`Skill '${flags.skill}' not found. Available: ${subs.join(', ')}`);
  }
  throw new Error(`Source contains multiple skills; select one with --skill ID. Available: ${subs.join(', ')}`);
}

function chooseSkill(source, opts, repoBase) {
  // A git URL may include #ref.
  let ref = opts.ref || null;
  let location = source;
  const hash = /^(https?:\/\/.*?)#([^#]+)$/.exec(source);
  if (hash) {
    location = hash[1];
    if (!ref) ref = hash[2];
  }
  if (isGitUrl(source)) {
    const tmp = tempDir('git');
    let cloned = false;
    try {
      if (ref && !/^[0-9a-f]{7,40}$/i.test(ref)) {
        const r = spawnSync('git', ['clone', '--quiet', '--depth', '1', '--branch', ref, location, tmp], { encoding: 'utf8', timeout: 180000 });
        if (r.status === 0) cloned = true;
        else removePath(tmp), fs.mkdirSync(tmp, { recursive: true });
      }
      if (!cloned) {
        runGit(['clone', '--quiet', location, tmp]);
        if (ref) {
          runGit(['fetch', '--quiet', 'origin', ref], tmp);
          runGit(['checkout', '--quiet', '--detach', ref], tmp);
        }
      }
      const commit = runGit(['rev-parse', 'HEAD'], tmp);
      const pinned = Boolean(ref && /^[0-9a-f]{7,40}$/i.test(ref));
      const picked = findSkillDir(tmp, opts);
      const relSub = picked.dir ? path.relative(tmp, picked.dir).split(path.sep).join('/') : null;
      return {
        picked,
        tmp,
        sourceInfo: {
          type: 'git',
          url: location,
          ref: ref || null,
          commit,
          pinned,
          path: relSub || null
        },
        cleanup: () => removePath(tmp)
      };
    } catch (err) {
      removePath(tmp);
      throw err;
    }
  }
  const abs = path.resolve(source);
  if (!exists(abs)) throw new Error(`Source not found: ${source}`);
  let picked;
  if (fs.statSync(abs).isDirectory() && exists(path.join(abs, 'SKILL.md')) && !opts.path) {
    picked = { dir: abs, flatFile: null, id: path.basename(abs) };
  } else if (fs.statSync(abs).isFile() && /\.md$/i.test(abs) && !opts.path) {
    picked = { dir: null, flatFile: abs, id: path.basename(abs).replace(/\.md$/i, '') };
  } else {
    picked = findSkillDir(abs, opts);
  }
  return {
    picked,
    tmp: null,
    sourceInfo: { type: 'local', path: abs },
    cleanup: () => {}
  };
}

function stageSkill(source, opts) {
  const flags = opts || {};
  // Resolve relative local sources before any directory change is impossible
  // (we never chdir, but keep paths absolute for records).
  const chosen = chooseSkill(source, flags);
  const id = flags.id || chosen.picked.id;
  const invalid = validateSkillId(id);
  if (invalid) {
    chosen.cleanup();
    throw new Error(`Unsafe skill id '${id}': ${invalid}`);
  }
  if (RESERVED_IDS.has(id.toLowerCase())) {
    chosen.cleanup();
    throw new Error(`Skill id '${id}' is reserved for Quorum`);
  }
  const stage = tempDir('stage');
  try {
    const dest = path.join(stage, 'skill');
    ensureDir(dest);
    if (chosen.picked.dir) {
      const entries = fs.readdirSync(chosen.picked.dir).filter((n) => n !== '.git');
      for (const entry of entries) {
        copyTree(path.join(chosen.picked.dir, entry), path.join(dest, entry));
      }
    } else {
      fs.copyFileSync(chosen.picked.flatFile, path.join(dest, 'SKILL.md'));
      chosen.sourceInfo.type = 'local-flat';
    }
    if (!exists(path.join(dest, 'SKILL.md'))) throw new Error('Staged skill is missing SKILL.md');
    const meta = readSkillMetadata(dest, false);
    const audit = auditSkill(dest);
    const sourceInfo = { ...chosen.sourceInfo };
    if (sourceInfo.type === 'git') {
      sourceInfo.path = sourceInfo.path || null;
    }
    const cleanup = () => {
      removePath(stage);
      chosen.cleanup();
    };
    return { id, stageDir: dest, stageRoot: stage, source: sourceInfo, meta, audit, cleanup };
  } catch (err) {
    removePath(stage);
    chosen.cleanup();
    throw err;
  }
}

function compareTrees(a, b) {
  const mapA = new Map();
  const mapB = new Map();
  const collect = (root, map) => {
    for (const e of walkFiles(root)) {
      if (e.type === 'file') map.set(e.path, sha256File(path.join(root, e.path)));
      else if (e.type === 'symlink') map.set(e.path, `link:${e.target}`);
    }
  };
  collect(a, mapA);
  collect(b, mapB);
  const added = [];
  const removed = [];
  const changed = [];
  for (const [k, v] of mapB) {
    if (!mapA.has(k)) added.push(k);
    else if (mapA.get(k) !== v) changed.push(k);
  }
  for (const k of mapA.keys()) {
    if (!mapB.has(k)) removed.push(k);
  }
  return { added: added.sort(), removed: removed.sort(), changed: changed.sort() };
}

function expandHomePath(p) {
  if (!p) return p;
  let value = String(p);
  if (value === '~' || value.startsWith('~/') || value.startsWith('~\\')) {
    value = path.join(getHome(), value.slice(2));
  }
  return path.resolve(value);
}

function addSkill(root, source, opts) {
  const flags = opts || {};
  const staged = stageSkill(source, flags);
  try {
    const p = vaultPaths(root);
    const id = staged.id;
    const toDir = flags.toDir ? expandHomePath(flags.toDir) : null;
    const keepDir = flags.keepDir || (flags.keep ? (loadManifest(root).nativeKeepDir || null) : null);
    const resolvedKeepDir = keepDir || path.join(getHome(), '.config', 'opencode', 'skills');
    const destination = toDir
      ? path.join(toDir, id)
      : flags.keep
        ? path.join(resolvedKeepDir, id)
        : path.join(p.skills, id);
    const preview = {
      id,
      source: staged.source,
      meta: staged.meta,
      audit: staged.audit,
      keep: Boolean(flags.keep || toDir),
      destination
    };
    if (flags.dryRun || !flags.yes) {
      return { preview, dryRun: true };
    }
    ensureVault(root);
    if (toDir) {
      if (exists(destination)) throw new Error(`Native skill directory already exists: ${destination}`);
      ensureDir(toDir);
      copyTree(staged.stageDir, destination);
      const state = loadState(root);
      state.nativeSources = state.nativeSources || {};
      state.nativeSources[id] = {
        source: staged.source,
        path: destination,
        installedAt: new Date().toISOString()
      };
      saveState(root, state);
      return { preview, dryRun: false, kept: destination };
    }
    const manifest = loadManifest(root);
    if (flags.keep) {
      const nativeDir = path.join(resolvedKeepDir, id);
      if (exists(nativeDir)) throw new Error(`Native skill directory already exists: ${nativeDir}`);
      ensureDir(path.dirname(nativeDir));
      copyTree(staged.stageDir, nativeDir);
      if (!manifest.keep.some((k) => k.toLowerCase() === id.toLowerCase())) manifest.keep.push(id);
      saveManifest(root, manifest);
      buildIndex(root, { silent: true });
      return { preview, dryRun: false, kept: nativeDir };
    }
    if (manifest.entries[id] || exists(path.join(p.skills, id))) {
      throw new Error(`Skill already exists in vault: ${id}. Use update or remove/--accept-incoming.`);
    }
    const { createSnapshot } = require('./backup');
    const snapshot = createSnapshot(root, `add-${id}`);
    ensureDir(p.skills);
    // Copy into vault then delete the staging folder so the cleanup path stays simple.
    copyTree(staged.stageDir, path.join(p.skills, id));
    const now = new Date().toISOString();
    manifest.entries[id] = {
      id,
      name: normalizeText(staged.meta.name || id),
      description: staged.meta.description,
      headings: staged.meta.headings,
      path: `skills/${id}/SKILL.md`,
      hash: hashDirectory(path.join(p.skills, id)),
      size: skillSize(path.join(p.skills, id)),
      addedAt: now,
      updatedAt: now,
      enabled: true,
      origin: { path: staged.source.type === 'local' ? staged.source.path : null, type: staged.source.type, host: 'manual' },
      source: staged.source
    };
    saveManifest(root, manifest);
    buildIndex(root, { silent: true });
    return { preview, dryRun: false, snapshot };
  } finally {
    staged.cleanup();
  }
}

function updateSkill(root, id, opts) {
  const flags = opts || {};
  const manifest = loadManifest(root);
  const entry = manifest.entries[id];
  if (!entry) throw new Error(`Skill not in vault: ${id}`);
  if (!entry.source || entry.source.type !== 'git' || !entry.source.url) {
    throw new Error(`Skill ${id} is not git-sourced; explicit local updates are not supported. Remove and re-add instead.`);
  }
  if (entry.source.pinned) {
    return { id, status: 'pinned', message: `Skill ${id} is pinned to commit ${entry.source.commit}; edit --ref to move it.` };
  }
  const staged = stageSkill(entry.source.url, { ref: entry.source.ref, path: entry.source.path, id });
  try {
    const p = vaultPaths(root);
    const vaultDir = path.join(p.skills, id);
    const diff = compareTrees(vaultDir, staged.stageDir);
    const upToDate = !diff.added.length && !diff.removed.length && !diff.changed.length;
    const result = {
      id,
      status: upToDate ? 'up-to-date' : 'update-available',
      currentCommit: entry.source.commit,
      nextCommit: staged.source.commit,
      diff,
      meta: staged.meta,
      audit: staged.audit,
      source: staged.source
    };
    if (flags.check || flags.dryRun || !flags.yes || upToDate) {
      return { ...result, dryRun: true };
    }
    const { createSnapshot } = require('./backup');
    const snapshot = createSnapshot(root, `update-${id}`);
    removePath(vaultDir);
    copyTree(staged.stageDir, vaultDir);
    const now = new Date().toISOString();
    entry.name = normalizeText(staged.meta.name || id);
    entry.description = staged.meta.description;
    entry.headings = staged.meta.headings;
    entry.hash = hashDirectory(vaultDir);
    entry.size = skillSize(vaultDir);
    entry.updatedAt = now;
    entry.origin = { ...(entry.origin || {}), type: 'git' };
    entry.source = { ...entry.source, ...staged.source, url: entry.source.url, ref: entry.source.ref, pinned: false };
    saveManifest(root, manifest);
    buildIndex(root, { silent: true });
    return { ...result, status: 'updated', dryRun: false, snapshot };
  } finally {
    staged.cleanup();
  }
}

function updateNativeSkill(root, id, opts) {
  const flags = opts || {};
  const state = loadState(root);
  const record = state.nativeSources && state.nativeSources[id];
  if (!record || !record.path) throw new Error(`Skill ${id} has no tracked native install`);
  if (!record.source || record.source.type !== 'git' || !record.source.url) {
    throw new Error(`Skill ${id} is not git-sourced; explicit local updates are not supported. Remove and re-add instead.`);
  }
  if (record.source.pinned) {
    return { id, status: 'pinned', message: `Skill ${id} is pinned to commit ${record.source.commit}; edit --ref to move it.` };
  }
  const targetDir = record.path;
  if (!exists(targetDir)) throw new Error(`Tracked native skill path is missing: ${targetDir}`);
  const staged = stageSkill(record.source.url, { ref: record.source.ref, path: record.source.path, id });
  try {
    const diff = compareTrees(targetDir, staged.stageDir);
    const upToDate = !diff.added.length && !diff.removed.length && !diff.changed.length;
    const result = {
      id,
      status: upToDate ? 'up-to-date' : 'update-available',
      currentCommit: record.source.commit,
      nextCommit: staged.source.commit,
      diff,
      meta: staged.meta,
      audit: staged.audit,
      source: staged.source
    };
    if (flags.check || flags.dryRun || !flags.yes || upToDate) {
      return { ...result, dryRun: true };
    }
    const backupDir = path.join(root, 'backups', 'native-files');
    ensureDir(backupDir);
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const backup = path.join(backupDir, `${stamp}-${crypto.randomBytes(3).toString('hex')}-${id}`);
    copyTree(targetDir, backup);
    removePath(targetDir);
    copyTree(staged.stageDir, targetDir);
    state.nativeSources[id] = {
      ...record,
      source: { ...record.source, ...staged.source, url: record.source.url, ref: record.source.ref, pinned: false },
      updatedAt: new Date().toISOString()
    };
    saveState(root, state);
    return { ...result, status: 'updated', dryRun: false, snapshot: backup, backup };
  } finally {
    staged.cleanup();
  }
}

function listChanged(diff) {
  return [
    ...diff.added.map((f) => `+ ${f}`),
    ...diff.changed.map((f) => `~ ${f}`),
    ...diff.removed.map((f) => `- ${f}`)
  ];
}

module.exports = { isGitUrl, stageSkill, addSkill, updateSkill, updateNativeSkill, compareTrees, listChanged };
