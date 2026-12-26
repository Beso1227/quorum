// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const path = require('path');
const {
  getQuorumHome,
  getRuntimeRoot,
  getSourceRoot,
  getRuntimeVersion,
  ensureDir,
  exists,
  readJson,
  writeJson,
  atomicWrite,
  sha256,
  sha256File,
  copyTree,
  removePath,
  walkFiles
} = require('./util');

const RUNTIME_MARKER = 'quorum-skills-runtime:owned';
const OWNED_MARKERS = [
  RUNTIME_MARKER,
  'quorum-skill-manager:owned',
  'quorum-rules:owned',
  'quorum-fallback-router:owned',
  'quorum-skill-router-agent:owned',
  'quorum-skill-router-plugin:owned'
];
const MANIFEST_NAME = 'runtime.json';

function runtimeManifestPath() {
  return path.join(getRuntimeRoot(), MANIFEST_NAME);
}

function isOwnedFile(file) {
  try {
    const text = fs.readFileSync(file, 'utf8');
    return OWNED_MARKERS.some((marker) => text.includes(marker));
  } catch (_) {
    return false;
  }
}

function collectSourceFiles(sourceRoot) {
  const files = [];
  const bin = path.join(sourceRoot, 'bin', 'quorum-skills.js');
  if (exists(bin)) files.push({ abs: bin, rel: 'bin/quorum-skills.js' });
  const libRoot = path.join(sourceRoot, 'lib', 'skills');
  if (exists(libRoot)) {
    for (const name of fs.readdirSync(libRoot)) {
      if (!/\.js$/i.test(name)) continue;
      files.push({ abs: path.join(libRoot, name), rel: `lib/quorum-skills/skills/${name}` });
    }
  }
  const hostRoot = path.join(sourceRoot, 'host');
  if (exists(hostRoot)) {
    for (const entry of walkFiles(hostRoot)) {
      if (entry.type !== 'file') continue;
      files.push({
        abs: path.join(hostRoot, entry.path),
        rel: `lib/quorum-skills/host/${entry.path.replace(/\\/g, '/')}`
      });
    }
  }
  return files.sort((a, b) => a.rel.localeCompare(b.rel));
}

function runtimeStatus() {
  const manifestPath = runtimeManifestPath();
  const manifest = readJson(manifestPath, null);
  if (!manifest || manifest.product !== 'quorum-skills-runtime') {
    return { installed: false, root: getRuntimeRoot(), version: null, files: 0, missing: [], modified: [] };
  }
  const home = getQuorumHome();
  const missing = [];
  const modified = [];
  for (const [rel, hash] of Object.entries(manifest.files || {})) {
    const abs = path.join(home, rel.split('/').join(path.sep));
    if (!exists(abs)) { missing.push(rel); continue; }
    try {
      if (sha256File(abs) !== hash) modified.push(rel);
    } catch (_) {
      modified.push(rel);
    }
  }
  return {
    installed: true,
    root: getRuntimeRoot(),
    version: manifest.version || null,
    installedAt: manifest.installedAt || null,
    files: Object.keys(manifest.files || {}).length,
    missing,
    modified
  };
}

function installRuntime(options) {
  const opts = options || {};
  const sourceRoot = path.resolve(opts.sourceRoot || getSourceRoot());
  const home = getQuorumHome();
  const root = getRuntimeRoot();
  const files = collectSourceFiles(sourceRoot);
  if (!files.length) throw new Error(`No runtime files found under ${sourceRoot}`);

  // Preview: compute what would change without touching disk.
  const oldManifest = readJson(runtimeManifestPath(), null);
  const oldOk = oldManifest && oldManifest.product === 'quorum-skills-runtime';
  const plan = { root, files: files.length, write: [], unchanged: [], skipped: [] };
  for (const f of files) {
    const dest = path.join(home, f.rel.split('/').join(path.sep));
    if (!exists(dest)) {
      plan.write.push(f.rel);
      continue;
    }
    if (!oldOk && !isOwnedFile(dest)) {
      plan.skipped.push({ rel: f.rel, reason: 'existing unrelated file' });
      continue;
    }
    if (!isOwnedFile(dest)) {
      plan.skipped.push({ rel: f.rel, reason: 'missing ownership marker' });
      continue;
    }
    try {
      if (sha256File(dest) === sha256File(f.abs)) plan.unchanged.push(f.rel);
      else plan.write.push(f.rel);
    } catch (_) {
      plan.write.push(f.rel);
    }
  }
  if (plan.skipped.length) {
    throw new Error(`Refusing to overwrite unrelated runtime files: ${plan.skipped.map((s) => s.rel).join(', ')}`);
  }
  if (!opts.yes && !opts.dryRun) return { dryRun: true, plan };
  if (opts.dryRun) return { dryRun: true, plan };

  ensureDir(path.dirname(path.join(home, 'bin', 'quorum-skills.js')));
  ensureDir(root);
  const hashes = {};
  for (const f of files) {
    const dest = path.join(home, f.rel.split('/').join(path.sep));
    ensureDir(path.dirname(dest));
    const data = fs.readFileSync(f.abs);
    atomicWrite(dest, data);
    try { fs.chmodSync(dest, fs.statSync(f.abs).mode); } catch (_) { /* ignore */ }
    hashes[f.rel] = sha256(data);
  }
  const manifest = {
    schema: 1,
    product: 'quorum-skills-runtime',
    marker: RUNTIME_MARKER,
    version: getRuntimeVersion(),
    installedAt: new Date().toISOString(),
    files: hashes
  };
  writeJson(runtimeManifestPath(), manifest);
  return { dryRun: false, root, installed: files.length, version: manifest.version, plan };
}

function removeRuntime(options) {
  const opts = options || {};
  const home = getQuorumHome();
  const root = getRuntimeRoot();
  const manifestPath = runtimeManifestPath();
  const manifest = readJson(manifestPath, null);
  const owned = manifest && manifest.product === 'quorum-skills-runtime';
  const targets = [];
  if (owned) {
    for (const rel of Object.keys(manifest.files || {})) {
      const abs = path.join(home, rel.split('/').join(path.sep));
      if (exists(abs)) targets.push({ rel, abs });
    }
  } else {
    // Fallback for runtimes copied without a manifest: only marker-tagged files.
    if (exists(root)) {
      for (const entry of walkFiles(root)) {
        if (entry.type !== 'file') continue;
        const abs = path.join(root, entry.path);
        if (isOwnedFile(abs)) targets.push({ rel: `lib/quorum-skills/${entry.path}`, abs });
      }
    }
    const bin = path.join(home, 'bin', 'quorum-skills.js');
    if (exists(bin) && isOwnedFile(bin)) targets.push({ rel: 'bin/quorum-skills.js', abs: bin });
  }
  const plan = { remove: [], kept: [] };
  for (const t of targets) {
    let keep = false;
    if (owned && manifest.files && manifest.files[t.rel]) {
      try {
        if (sha256File(t.abs) !== manifest.files[t.rel]) keep = true;
      } catch (_) {
        keep = true;
      }
    }
    if (keep) plan.kept.push(t.rel);
    else plan.remove.push(t.rel);
  }
  if (!opts.yes && !opts.dryRun) return { dryRun: true, plan, installed: owned };
  if (opts.dryRun) return { dryRun: true, plan, installed: owned };
  for (const rel of plan.remove) {
    removePath(path.join(home, rel.split('/').join(path.sep)));
  }
  if (owned) removePath(manifestPath);
  // Remove empty owned directories, never shared parents.
  const dirs = [root, path.join(root, 'skills'), path.join(root, 'host')];
  for (const d of dirs) {
    try {
      if (exists(d) && fs.readdirSync(d).length === 0) fs.rmdirSync(d);
    } catch (_) { /* ignore */ }
  }
  try {
    const libDir = path.join(home, 'lib');
    if (exists(libDir) && fs.readdirSync(libDir).length === 0) fs.rmdirSync(libDir);
  } catch (_) { /* ignore */ }
  // Keep bin/quorum-skills.js only if it was modified (reported in kept); remove empty bin.
  try {
    const binDir = path.join(home, 'bin');
    if (exists(binDir) && fs.readdirSync(binDir).length === 0) fs.rmdirSync(binDir);
  } catch (_) { /* ignore */ }
  return { dryRun: false, plan, installed: owned };
}

module.exports = {
  RUNTIME_MARKER,
  runtimeManifestPath,
  runtimeStatus,
  installRuntime,
  removeRuntime,
  collectSourceFiles
};
