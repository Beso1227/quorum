// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  getHome,
  getVaultRoot,
  ensureDir,
  exists,
  isSymlink,
  readJson,
  copyTree,
  removePath,
  movePath,
  walkFiles,
  normalizeText,
  validateSkillId
} = require('./util');
const { parseFrontmatter, extractHeadings } = require('./frontmatter');
const { globalSkillRoots, projectSkillRoots } = require('./hosts');

const DISABLED_SUFFIX = '.quorum-disabled';
const SKILL_FILE = 'SKILL.md';
const DISABLED_SKILL_FILE = `${SKILL_FILE}${DISABLED_SUFFIX}`;
const RESERVED_DISCOVERY_IDS = new Set(['quorum', 'quorum-skill-manager', 'quorum-update']);

function expandHome(p) {
  if (!p) return p;
  let value = String(p);
  if (value === '~' || value.startsWith('~/') || value.startsWith('~\\')) {
    value = path.join(getHome(), value.slice(2));
  }
  return path.resolve(value);
}

function pathKey(p) {
  const abs = path.resolve(p);
  return process.platform === 'win32' ? abs.toLowerCase() : abs;
}

function isInside(parent, child) {
  const p = pathKey(parent);
  const c = pathKey(child);
  return c === p || c.startsWith(p + path.sep);
}

function isDirectory(p) {
  try { return fs.statSync(p).isDirectory(); } catch (_) { return false; }
}

function isFile(p) {
  try { return fs.statSync(p).isFile(); } catch (_) { return false; }
}

function loadCustomRoots(vaultRoot) {
  const base = vaultRoot || getVaultRoot();
  const state = readJson(path.join(base, 'state.json'), null);
  const list = state && Array.isArray(state.customRoots) ? state.customRoots : [];
  return list.filter((r) => r && r.path);
}

function discoverRoots(options) {
  const opts = options || {};
  const home = opts.home || getHome();
  const vaultRoot = opts.vaultRoot || getVaultRoot();
  const roots = [];
  if (opts.includeGlobal !== false) {
    for (const r of globalSkillRoots(home)) {
      roots.push({
        path: r.path,
        host: r.host,
        scope: 'global',
        label: r.host,
        custom: false
      });
    }
  }
  const projectDir = opts.projectDir || opts.cwd || process.env.QUORUM_PROJECT_DIR || process.cwd();
  if (opts.includeProject !== false && projectDir) {
    for (const r of projectSkillRoots(projectDir)) {
      roots.push({
        path: r.path,
        host: r.host,
        scope: 'project',
        label: r.host,
        custom: false,
        projectDir: path.resolve(projectDir)
      });
    }
  }
  if (opts.includeCustom !== false) {
    for (const r of loadCustomRoots(vaultRoot)) {
      const p = expandHome(typeof r === 'string' ? r : r.path);
      if (!p) continue;
      roots.push({
        path: p,
        host: (r && r.host) || 'custom',
        scope: (r && r.scope) || 'custom',
        label: (r && r.label) || path.basename(p),
        custom: true
      });
    }
  }
  if (opts.customRoots) {
    for (const r of opts.customRoots) {
      const p = expandHome(typeof r === 'string' ? r : r.path);
      if (!p) continue;
      roots.push({
        path: p,
        host: (r && r.host) || 'custom',
        scope: (r && r.scope) || 'custom',
        label: (r && r.label) || path.basename(p),
        custom: true
      });
    }
  }
  for (const extra of opts.extraRoots || []) {
    const raw = typeof extra === 'string' ? extra : extra && extra.path;
    if (!raw) continue;
    const p = expandHome(raw);
    roots.push({
      path: p,
      host: (extra && extra.host) || 'custom',
      scope: (extra && extra.scope) || 'custom',
      label: (extra && extra.label) || path.basename(p),
      custom: true
    });
  }
  const only = Array.isArray(opts.onlyRoots) && opts.onlyRoots.length
    ? new Set(opts.onlyRoots.map((r) => pathKey(expandHome(typeof r === 'string' ? r : r && r.path))))
    : null;
  const seen = new Set();
  const out = [];
  for (const r of roots) {
    if (!r || !r.path) continue;
    const abs = path.resolve(r.path);
    const key = pathKey(abs);
    if (only && !only.has(key)) continue;
    if (seen.has(key)) continue;
    if (isInside(vaultRoot, abs)) continue;
    seen.add(key);
    out.push({
      path: abs,
      host: r.host || 'custom',
      scope: r.scope || 'custom',
      label: r.label || path.basename(abs),
      custom: Boolean(r.custom),
      projectDir: r.projectDir || null,
      exists: isDirectory(abs)
    });
  }
  const order = { global: 0, project: 1, custom: 2 };
  out.sort((a, b) => (order[a.scope] ?? 3) - (order[b.scope] ?? 3)
    || a.host.localeCompare(b.host) || a.path.localeCompare(b.path));
  return out;
}

function parseYamlBool(value) {
  if (value === true) return true;
  const v = String(value == null ? '' : value).trim().toLowerCase();
  return v === 'true' || v === 'yes' || v === 'on' || v === '1';
}

function readMetadataFile(skillFile) {
  let text = '';
  try { text = fs.readFileSync(skillFile, 'utf8'); } catch (_) { text = ''; }
  const parsed = parseFrontmatter(text);
  return {
    name: normalizeText(parsed.data.name || ''),
    description: normalizeText(parsed.data.description || ''),
    rawDescription: parsed.data.description || '',
    headings: extractHeadings(parsed.body),
    hasFrontmatter: parsed.hasFrontmatter,
    disableModelInvocation: parseYamlBool(parsed.data['disable-model-invocation'])
  };
}

function readMetadata(target) {
  if (!target) return readMetadataFile('');
  if (isDirectory(target)) {
    const active = path.join(target, SKILL_FILE);
    if (exists(active)) return readMetadataFile(active);
    const disabled = path.join(target, DISABLED_SKILL_FILE);
    if (exists(disabled)) return readMetadataFile(disabled);
    return readMetadataFile(active);
  }
  return readMetadataFile(target);
}

function validateSkill(id, meta) {
  const errors = [];
  const warnings = [];
  const badId = validateSkillId(id);
  if (badId) errors.push({ code: 'id.invalid', message: badId });
  if (!meta.hasFrontmatter) {
    errors.push({ code: 'frontmatter.missing', message: 'SKILL.md has no YAML frontmatter' });
  }
  if (!meta.description) {
    errors.push({ code: 'description.missing', message: 'frontmatter description is missing' });
  } else if (meta.description.length > 1024) {
    errors.push({ code: 'description.too-long', message: `description is ${meta.description.length} chars (max 1024)` });
  }
  if (!meta.name) warnings.push({ code: 'name.missing', message: 'frontmatter name is missing' });
  return { ok: errors.length === 0, errors, warnings };
}

function scanSkills(options) {
  const opts = options || {};
  const roots = opts.roots || discoverRoots(opts);
  const skills = [];
  const skipped = [];
  for (const root of roots) {
    if (!root.exists && !isDirectory(root.path)) continue;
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
      let disabled = false;
      const directoryLike = entry.isDirectory() || (entry.isSymbolicLink() && isDirectory(full));
      if (directoryLike) {
        const activeFile = path.join(full, SKILL_FILE);
        const disabledFile = path.join(full, DISABLED_SKILL_FILE);
        if (exists(activeFile)) {
          id = name;
          type = 'dir';
          skillFile = activeFile;
        } else if (exists(disabledFile)) {
          id = name;
          type = 'dir';
          skillFile = disabledFile;
          disabled = true;
        } else {
          continue;
        }
      } else {
        let baseName = name;
        if (name.endsWith(DISABLED_SUFFIX)) {
          disabled = true;
          baseName = name.slice(0, -DISABLED_SUFFIX.length);
        }
        if (!/\.md$/i.test(baseName) || baseName.toLowerCase() === 'readme.md') continue;
        id = baseName.replace(/\.md$/i, '');
        type = 'flat';
        skillFile = full;
      }
      const invalid = validateSkillId(id);
      if (invalid) {
        skipped.push({ id, source: full, reason: invalid });
        continue;
      }
      let meta;
      try {
        meta = readMetadataFile(skillFile);
      } catch (err) {
        skipped.push({ id, source: full, reason: `unreadable: ${err.message}` });
        continue;
      }
      const health = validateSkill(id, meta);
      skills.push({
        id,
        name: meta.name || id,
        metaName: meta.name || '',
        disableModelInvocation: Boolean(meta.disableModelInvocation),
        description: meta.description,
        rawDescription: meta.rawDescription,
        headings: meta.headings,
        descriptionLength: meta.description.length,
        descriptionTokensRough: Math.ceil(meta.description.length / 4),
        path: full,
        skillFile,
        dir: type === 'dir' ? full : null,
        root: root.path,
        rootLabel: root.label,
        host: root.host,
        scope: root.scope,
        type,
        symlink: isSymlink(full),
        disabled,
        enabled: !disabled,
        reserved: RESERVED_DISCOVERY_IDS.has(id.toLowerCase()),
        health,
        duplicate: false
      });
    }
  }
  const groups = new Map();
  for (const s of skills) {
    if (s.reserved) continue;
    const key = s.id.toLowerCase();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  const duplicates = [];
  for (const arr of groups.values()) {
    if (arr.length < 2) continue;
    for (const s of arr) s.duplicate = true;
    duplicates.push({
      id: arr[0].id,
      paths: arr.map((s) => s.path),
      entries: arr.map((s) => ({ scope: s.scope, host: s.host, path: s.path }))
    });
  }
  return { roots, skills, skipped, duplicates };
}

function summarizeRoots(scan) {
  const counts = new Map();
  for (const s of scan.skills) {
    const key = pathKey(s.root);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return scan.roots.map((r) => ({ ...r, skills: counts.get(pathKey(r.path)) || 0 }));
}

function filterSkills(skills, opts) {
  const o = opts || {};
  const scope = o.scope && o.scope !== 'all' ? String(o.scope).toLowerCase() : null;
  const host = o.host ? String(o.host).toLowerCase() : null;
  const root = o.root ? pathKey(o.root) : null;
  const roots = Array.isArray(o.roots) && o.roots.length ? new Set(o.roots.map(pathKey)) : null;
  return skills.filter((s) => {
    if (scope && String(s.scope).toLowerCase() !== scope) return false;
    if (host && String(s.host).toLowerCase() !== host) return false;
    if (root && pathKey(s.root) !== root) return false;
    if (roots && !roots.has(pathKey(s.root))) return false;
    if (o.includeDisabled === false && s.disabled) return false;
    if (o.disabledOnly && !s.disabled) return false;
    if (o.enabledOnly && s.disabled) return false;
    if (o.excludeReserved && s.reserved) return false;
    return true;
  });
}

function inspectPathSkill(input) {
  const abs = path.resolve(expandHome(String(input || '')));
  if (!exists(abs)) return null;
  let base = abs;
  let stat;
  try { stat = fs.lstatSync(abs); } catch (_) { return null; }
  let type;
  let skillFile;
  let id;
  let disabled = false;
  if (stat.isDirectory()) {
    const active = path.join(base, SKILL_FILE);
    const disabledFile = path.join(base, DISABLED_SKILL_FILE);
    if (exists(active)) {
      skillFile = active;
    } else if (exists(disabledFile)) {
      skillFile = disabledFile;
      disabled = true;
    } else {
      return null;
    }
    id = path.basename(base);
    type = 'dir';
  } else if (stat.isFile() || stat.isSymbolicLink()) {
    let name = path.basename(base);
    if (name === SKILL_FILE || name === DISABLED_SKILL_FILE) {
      base = path.dirname(base);
      id = path.basename(base);
      type = 'dir';
      skillFile = abs;
      disabled = name === DISABLED_SKILL_FILE;
    } else {
      if (name.endsWith(DISABLED_SUFFIX)) {
        disabled = true;
        name = name.slice(0, -DISABLED_SUFFIX.length);
      }
      if (!/\.md$/i.test(name)) return null;
      id = name.replace(/\.md$/i, '');
      if (id.toLowerCase() === 'readme') return null;
      type = 'flat';
      skillFile = abs;
    }
  } else {
    return null;
  }
  const meta = readMetadataFile(skillFile);
  const root = path.dirname(base);
  return {
    id,
    name: meta.name || id,
    description: meta.description,
    rawDescription: meta.rawDescription,
    headings: meta.headings,
    descriptionLength: meta.description.length,
    descriptionTokensRough: Math.ceil(meta.description.length / 4),
    path: base,
    skillFile,
    dir: type === 'dir' ? base : null,
    root,
    rootLabel: path.basename(root),
    host: 'custom',
    scope: 'path',
    type,
    symlink: isSymlink(base),
    disabled,
    enabled: !disabled,
    reserved: RESERVED_DISCOVERY_IDS.has(id.toLowerCase()),
    duplicate: false,
    health: validateSkill(id, meta)
  };
}

function inspectNative(target) {
  const files = target.type === 'flat'
    ? [{ path: path.basename(target.skillFile || target.path), type: 'file', size: (() => { try { return fs.statSync(target.skillFile || target.path).size; } catch (_) { return 0; } })() }]
    : walkFiles(target.path);
  return { files };
}

function assertMutable(target) {
  if (target && target.reserved) {
    throw new Error(`Skill '${target.id}' is reserved for Quorum; manage it with host commands instead.`);
  }
}

function disableNativeSkill(target) {
  assertMutable(target);
  if (target.disabled) throw new Error(`Skill is already disabled: ${target.path}`);
  if (target.type === 'dir') {
    const from = path.join(target.path, SKILL_FILE);
    const to = path.join(target.path, DISABLED_SKILL_FILE);
    if (!exists(from)) throw new Error(`Skill file is missing: ${from}`);
    if (exists(to)) throw new Error(`Cannot disable: destination already exists: ${to}`);
    fs.renameSync(from, to);
    return { from, to };
  }
  const from = target.path;
  const to = `${from}${DISABLED_SUFFIX}`;
  if (!exists(from)) throw new Error(`Skill is missing: ${from}`);
  if (exists(to)) throw new Error(`Cannot disable: destination already exists: ${to}`);
  fs.renameSync(from, to);
  return { from, to };
}

function enableNativeSkill(target) {
  assertMutable(target);
  if (target.type === 'dir') {
    const from = path.join(target.path, DISABLED_SKILL_FILE);
    const to = path.join(target.path, SKILL_FILE);
    if (!exists(from)) throw new Error(`Skill is not disabled: ${target.path}`);
    if (exists(to)) throw new Error(`Cannot enable: destination already exists: ${to}`);
    fs.renameSync(from, to);
    return { from, to };
  }
  const from = target.path;
  if (!from.endsWith(DISABLED_SUFFIX)) throw new Error(`Skill is not disabled: ${from}`);
  const to = from.slice(0, -DISABLED_SUFFIX.length);
  if (!exists(from)) throw new Error(`Disabled skill is missing: ${from}`);
  if (exists(to)) throw new Error(`Cannot enable: destination already exists: ${to}`);
  fs.renameSync(from, to);
  return { from, to };
}

function stamp() {
  return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
}

function uniqueSuffix() {
  return crypto.randomBytes(3).toString('hex');
}

function removeNativeSkill(target, options) {
  const opts = options || {};
  assertMutable(target);
  const vaultRoot = opts.vaultRoot || getVaultRoot();
  const backupDir = path.join(vaultRoot, 'backups', 'native-files');
  const backup = path.join(backupDir, `${stamp()}-${uniqueSuffix()}-${target.id}`);
  ensureDir(backupDir);
  copyTree(target.path, backup);
  let trash = null;
  if (opts.purge) {
    removePath(target.path);
  } else {
    const trashDir = path.join(vaultRoot, 'trash');
    ensureDir(trashDir);
    trash = path.join(trashDir, `${stamp()}-${uniqueSuffix()}-${target.id}`);
    movePath(target.path, trash);
  }
  return { id: target.id, removed: target.path, backup, trash, purge: Boolean(opts.purge) };
}

module.exports = {
  DISABLED_SUFFIX,
  SKILL_FILE,
  DISABLED_SKILL_FILE,
  RESERVED_DISCOVERY_IDS,
  expandHome,
  pathKey,
  isInside,
  loadCustomRoots,
  discoverRoots,
  scanSkills,
  summarizeRoots,
  filterSkills,
  validateSkill,
  readMetadata,
  readMetadataFile,
  inspectPathSkill,
  inspectNative,
  assertMutable,
  disableNativeSkill,
  enableNativeSkill,
  removeNativeSkill
};
