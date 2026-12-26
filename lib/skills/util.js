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

function copyTree(src, dest) {
  const st = fs.lstatSync(src);
  ensureDir(path.dirname(dest));
  if (st.isSymbolicLink()) {
    const target = fs.readlinkSync(src);
    let type = 'file';
    try {
      if (fs.statSync(src).isDirectory()) type = process.platform === 'win32' ? 'junction' : 'dir';
    } catch (_) { /* dangling link: preserve as file link */ }
    try {
      const dst = fs.lstatSync(dest);
      if (dst.isSymbolicLink() || !dst.isDirectory()) fs.unlinkSync(dest);
      else removePath(dest);
    } catch (_) { /* destination does not exist */ }
    fs.symlinkSync(target, dest, type);
    return;
  }
  if (st.isDirectory()) {
    ensureDir(dest);
    for (const entry of fs.readdirSync(src)) {
      copyTree(path.join(src, entry), path.join(dest, entry));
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

function walkFiles(root, base) {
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
    const full = path.join(root, entry.name);
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    let st;
    try { st = fs.lstatSync(full); } catch (_) { continue; }
    if (st.isSymbolicLink()) {
      out.push({ path: rel, type: 'symlink', target: fs.readlinkSync(full) });
    } else if (st.isDirectory()) {
      out.push({ path: rel, type: 'dir' });
      out.push(...walkFiles(full, rel));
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
      h.update(entry.target || '');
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
  const boolFlags = new Set(['--yes', '--dry-run', '--json', '--all', '--purge', '--fallback',
    '--native', '--vault', '--check', '--quiet', '--help', '--confirm-purge', '--unset']);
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
  removePath,
  walkFiles,
  hashDirectory,
  formatBytes,
  movePath,
  parseArgs,
  log,
  warn
};
