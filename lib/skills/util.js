// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

function getHome() {
  if (process.platform === 'win32') {
    return process.env.USERPROFILE || process.env.HOME || os.homedir();
  }
  return process.env.HOME || process.env.USERPROFILE || os.homedir();
}

function getQuorumHome() {
  if (process.env.QUORUM_HOME) return path.resolve(process.env.QUORUM_HOME);
  return path.join(getHome(), '.quorum');
}

function getVaultRoot() {
  return path.join(getQuorumHome(), 'skill-vault');
}

function getRuntimeVersion() {
  try {
    const pkg = path.resolve(__dirname, '..', '..', 'package.json');
    if (fs.existsSync(pkg)) return JSON.parse(fs.readFileSync(pkg, 'utf8')).version || '0.0.0';
  } catch (_) {
    // ignore
  }
  try {
    const installed = path.join(__dirname, '..', 'runtime.json');
    if (fs.existsSync(installed)) return JSON.parse(fs.readFileSync(installed, 'utf8')).version || '0.0.0';
  } catch (_) {
    // ignore
  }
  return '0.0.0';
}

function getTemplateRoot() {
  const installed = path.join(__dirname, '..', 'host');
  if (fs.existsSync(installed)) return installed;
  return path.resolve(__dirname, '..', '..', 'host');
}

function getSourceRoot() {
  return path.resolve(__dirname, '..', '..');
}

function getRuntimeRoot() {
  return path.join(getQuorumHome(), 'lib', 'quorum-skills');
}

function isInstalledRuntime() {
  return path.resolve(__dirname).startsWith(path.resolve(getRuntimeRoot()) + path.sep);
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function exists(p) {
  try {
    fs.lstatSync(p);
    return true;
  } catch (_) {
    return false;
  }
}

function isSymlink(p) {
  try {
    return fs.lstatSync(p).isSymbolicLink();
  } catch (_) {
    return false;
  }
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (_) {
    return fallback;
  }
}

function atomicWrite(file, data, encoding) {
  ensureDir(path.dirname(file));
  const tmp = `${file}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
  fs.writeFileSync(tmp, data, encoding || 'utf8');
  try {
    fs.renameSync(tmp, file);
  } catch (_) {
    try {
      fs.copyFileSync(tmp, file);
    } finally {
      try { fs.unlinkSync(tmp); } catch (__) { /* ignore */ }
    }
  }
}

function writeJson(file, value) {
  atomicWrite(file, `${JSON.stringify(value, null, 2)}\n`);
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function sha256File(file) {
  return sha256(fs.readFileSync(file));
}

function tokenEstimate(text) {
  return Math.ceil(String(text || '').length / 4);
}

// Strip terminal controls and newlines; keep readable text only.
function normalizeText(value) {
  return String(value || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/[\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeId(id) {
  return normalizeText(id).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'unknown';
}

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

function validateSkillId(id) {
  if (!id || typeof id !== 'string') return 'empty id';
  if (id.length > 100) return 'id too long';
  if (id === '.' || id === '..') return 'invalid id';
  if (id.includes('/') || id.includes('\\') || id.includes('\0')) return 'id contains a path separator';
  if (/[\u0000-\u001F\u007F]/.test(id)) return 'id contains control characters';
  if (id.startsWith('.')) return 'hidden ids are not supported';
  if (id.endsWith('.') || id.endsWith(' ')) return 'id ends with a dot or space';
  if (WINDOWS_RESERVED.test(id)) return 'Windows-reserved name';
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)) return 'id has unsupported characters';
  return null;
}

function realPathOrResolve(p) {
  try { return fs.realpathSync(p); } catch (_) { return path.resolve(p); }
}

function isPathInside(rootReal, targetReal) {
  if (process.platform === 'win32') {
    const r = rootReal.toLowerCase();
    const t = targetReal.toLowerCase();
    return t === r || t.startsWith(r + path.sep);
  }
  return targetReal === rootReal || targetReal.startsWith(rootReal + path.sep);
}

// Hash/compare identity for a symlink: links resolving inside the tree are
// identified by their tree-relative target (so a staged copy and the installed
// copy hash alike on Windows, where junctions store absolute targets);
// escaping/dangling links keep their raw target text.
function normalizedLinkTarget(root, relPath, target) {
  const rootReal = realPathOrResolve(root);
  const full = path.join(path.resolve(root), relPath);
  let resolved;
  try { resolved = fs.realpathSync(full); } catch (_) { resolved = path.resolve(path.dirname(full), target || ''); }
  const rel = path.relative(rootReal, resolved);
  if (rel && rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel)) {
    return rel.split(path.sep).join('/');
  }
  return target || '';
}

function copyTree(src, dest, opts) {
  const o = opts || {};
  const rootSrc = o.srcRoot || src;
  const rootDest = o.destRoot || dest;
  const rootSrcReal = o.__rootSrcReal || realPathOrResolve(rootSrc);
  const childOpts = {
    materializeUnsafeLinks: Boolean(o.materializeUnsafeLinks),
    srcRoot: rootSrc,
    destRoot: rootDest,
    __rootSrcReal: rootSrcReal,
    __seen: o.__seen || null
  };
  const st = fs.lstatSync(src);
  ensureDir(path.dirname(dest));
  if (st.isSymbolicLink()) {
    const target = fs.readlinkSync(src);
    let real = null;
    try { real = fs.realpathSync(src); } catch (_) { /* dangling link: recreate verbatim below */ }
    const insideRoot = real ? isPathInside(rootSrcReal, real) : false;
    if (real && o.materializeUnsafeLinks && !insideRoot) {
      // Escaping link explicitly allowed: copy the target content, never recreate the link.
      const seen = o.__seen || new Set();
      childOpts.__seen = seen;
      if (fs.statSync(src).isDirectory()) {
        const key = process.platform === 'win32' ? real.toLowerCase() : real;
        if (seen.has(key)) { ensureDir(dest); return; }
        seen.add(key);
        copyTree(real, dest, childOpts);
      } else {
        const targetStat = fs.statSync(src);
        fs.copyFileSync(src, dest);
        try { fs.chmodSync(dest, targetStat.mode); } catch (_) { /* ignore */ }
      }
      return;
    }
    let outTarget = target;
    const isRootItself = path.resolve(src) === path.resolve(rootSrc);
    if (real && insideRoot && path.isAbsolute(target) && !isRootItself) {
      // Windows junctions store absolute targets (even when created relative):
      // rebase to the matching location under the destination root so the copy
      // resolves inside the destination, not back into the source tree.
      const relInside = path.relative(rootSrcReal, real);
      const destAbs = path.resolve(rootDest, relInside);
      outTarget = path.relative(path.dirname(path.resolve(dest)), destAbs) || '.';
    }
    let type = 'file';
    try {
      if (fs.statSync(src).isDirectory()) type = process.platform === 'win32' ? 'junction' : 'dir';
    } catch (_) { /* dangling link: preserve as file link */ }
    try {
      const dst = fs.lstatSync(dest);
      if (dst.isSymbolicLink() || !dst.isDirectory()) fs.unlinkSync(dest);
      else removePath(dest);
    } catch (_) { /* destination does not exist */ }
    fs.symlinkSync(outTarget, dest, type);
    return;
  }
  if (st.isDirectory()) {
    ensureDir(dest);
    for (const entry of fs.readdirSync(src)) {
      copyTree(path.join(src, entry), path.join(dest, entry), childOpts);
    }
    return;
  }
  fs.copyFileSync(src, dest);
  try { fs.chmodSync(dest, st.mode); } catch (_) { /* ignore */ }
}

function removePath(target) {
  if (!exists(target)) return;
  const st = fs.lstatSync(target);
  if (st.isSymbolicLink() || !st.isDirectory()) {
    fs.unlinkSync(target);
    return;
  }
  for (const entry of fs.readdirSync(target)) {
    removePath(path.join(target, entry));
  }
  fs.rmdirSync(target);
}

const WALK_DEFAULT_MAX_ENTRIES = 10000;
const WALK_DEFAULT_MAX_DEPTH = 64;

function walkFiles(root, base, opts) {
  const o = opts || {};
  const maxEntries = o.maxEntries || WALK_DEFAULT_MAX_ENTRIES;
  const maxDepth = o.maxDepth || WALK_DEFAULT_MAX_DEPTH;
  const state = o.__state || { count: 0, warnedEntries: false, warnedDepth: false };
  const depth = o.__depth || 0;
  const out = [];
  const relBase = base || '';
  let entries = [];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch (_) {
    return out;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name === '.git') continue;
    if (state.count >= maxEntries) {
      if (!state.warnedEntries) {
        state.warnedEntries = true;
        warn(`walkFiles truncated at ${maxEntries} entries under ${root}`);
      }
      break;
    }
    const full = path.join(root, entry.name);
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    let st;
    try { st = fs.lstatSync(full); } catch (_) { continue; }
    state.count += 1;
    if (st.isSymbolicLink()) {
      out.push({ path: rel, type: 'symlink', target: fs.readlinkSync(full) });
    } else if (st.isDirectory()) {
      out.push({ path: rel, type: 'dir' });
      if (depth + 1 >= maxDepth) {
        if (!state.warnedDepth) {
          state.warnedDepth = true;
          warn(`walkFiles stopped at max depth ${maxDepth} under ${root}`);
        }
      } else {
        out.push(...walkFiles(full, rel, { maxEntries, maxDepth, __state: state, __depth: depth + 1 }));
      }
    } else {
      out.push({ path: rel, type: 'file', size: st.size });
    }
  }
  return out;
}

function hashDirectory(dir) {
  const entries = walkFiles(dir);
  const h = crypto.createHash('sha256');
  for (const entry of entries) {
    h.update(entry.path);
    h.update('\0');
    h.update(entry.type);
    h.update('\0');
    if (entry.type === 'symlink') {
      h.update(normalizedLinkTarget(dir, entry.path, entry.target || ''));
    } else if (entry.type === 'file') {
      h.update(fs.readFileSync(path.join(dir, entry.path)));
    }
    h.update('\0');
  }
  return h.digest('hex');
}

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function movePath(src, dest) {
  ensureDir(path.dirname(dest));
  if (exists(dest)) throw new Error(`Destination already exists: ${dest}`);
  try {
    fs.renameSync(src, dest);
    return;
  } catch (err) {
    if (!err || (err.code !== 'EXDEV' && err.code !== 'EPERM')) throw err;
  }
  // Cross-device fallback: copy, verify, then remove the source.
  copyTree(src, dest);
  removePath(src);
}

function parseArgs(argv) {
  const out = { _: [], flags: {}, multi: {} };
  const multiFlags = new Set(['--root', '--arg', '--skill-dir']);
  const boolFlags = new Set(['--yes', '--dry-run', '--json', '--all', '--purge',
    '--native', '--vault', '--check', '--quiet', '--help', '--confirm-purge', '--disabled']);
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('-')) {
      out._.push(a);
      continue;
    }
    let key = a;
    let value = true;
    const eq = a.indexOf('=');
    if (eq > 0) {
      key = a.slice(0, eq);
      value = a.slice(eq + 1);
    }
    if (value === true && !boolFlags.has(key)) {
      if (key === '--keep' && (i + 1 >= argv.length || argv[i + 1].startsWith('-'))) {
        value = true;
      } else if (i + 1 < argv.length && !argv[i + 1].startsWith('-')) {
        const next = argv[i + 1];
        value = next;
        i += 1;
      }
    }
    if (multiFlags.has(key)) {
      if (!out.multi[key]) out.multi[key] = [];
      out.multi[key].push(value);
    }
    if (key === '--keep') {
      if (!out.multi[key]) out.multi[key] = [];
      out.multi[key].push(value);
    }
    out.flags[key] = value;
  }
  return out;
}

function log(msg) {
  process.stdout.write(`${msg}\n`);
}

function warn(msg) {
  process.stderr.write(`[Quorum skills] Warning: ${msg}\n`);
}

// Redact credential-shaped substrings before tool output reaches the user:
// URL userinfo, key=value secrets, and well-known token prefixes.
function redactCredentials(text) {
  return String(text == null ? '' : text)
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s/@:]+:[^\s/@]+@/gi, '$1<redacted>@')
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, '$1<redacted>@')
    .replace(/\b(token|secret|password|passwd|api[_-]?key|access[_-]?key)\s*[:=]\s*[^\s,;]+/gi, '$1=<redacted>')
    .replace(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{10,}/g, '<redacted>')
    .replace(/\bgithub_pat_[A-Za-z0-9_]{10,}/g, '<redacted>')
    .replace(/\bsk-[A-Za-z0-9_-]{10,}/g, '<redacted>');
}

module.exports = {
  getHome,
  getQuorumHome,
  getVaultRoot,
  getRuntimeVersion,
  getTemplateRoot,
  getSourceRoot,
  getRuntimeRoot,
  isInstalledRuntime,
  ensureDir,
  exists,
  isSymlink,
  readJson,
  atomicWrite,
  writeJson,
  sha256,
  sha256File,
  tokenEstimate,
  normalizeText,
  sanitizeId,
  validateSkillId,
  copyTree,
  normalizedLinkTarget,
  isPathInside,
  removePath,
  walkFiles,
  hashDirectory,
  formatBytes,
  movePath,
  parseArgs,
  redactCredentials,
  log,
  warn
};
