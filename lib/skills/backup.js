// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { ensureDir, exists, copyTree, removePath, readJson, writeJson, log } = require('./util');

function backupsDir(root) {
  return path.join(root, 'backups');
}

function snapshotId(reason) {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z');
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${stamp}-${(reason || 'snapshot').replace(/[^a-z0-9-]/gi, '-').toLowerCase()}-${suffix}`;
}

function listSnapshots(root) {
  const dir = backupsDir(root);
  if (!exists(dir)) return [];
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const meta = readJson(path.join(full, 'snapshot.json'), null);
    if (meta) out.push({ ...meta, id: name, path: full });
  }
  out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return out;
}

function pruneSnapshots(root, keep, protectId) {
  const max = keep || 3;
  const all = listSnapshots(root);
  for (const snap of all.slice(max)) {
    if (snap.id === protectId) continue;
    try {
      removePath(snap.path);
    } catch (_) {
      /* ignore */
    }
  }
}

function createSnapshot(root, reason, options) {
  const opts = options || {};
  const dir = backupsDir(root);
  ensureDir(dir);
  const id = snapshotId(reason);
  const snap = path.join(dir, id);
  const data = path.join(snap, 'data');
  ensureDir(data);
  for (const name of ['manifest.json', 'index.json', 'catalog.md']) {
    const src = path.join(root, name);
    if (exists(src)) fs.copyFileSync(src, path.join(data, name));
  }
  const skills = path.join(root, 'skills');
  if (exists(skills)) copyTree(skills, path.join(data, 'skills'));
  const manifest = readJson(path.join(root, 'manifest.json'), { entries: {} });
  writeJson(path.join(snap, 'snapshot.json'), {
    schema: 1,
    id,
    createdAt: new Date().toISOString(),
    reason: reason || 'snapshot',
    entries: Object.keys(manifest.entries || {}).sort()
  });
  pruneSnapshots(root, opts.keep || 3, opts.protectId);
  return id;
}

function recoverSnapshot(root, id, options) {
  const opts = options || {};
  const dir = path.join(backupsDir(root), id);
  if (!id || id.includes('/') || id.includes('\\') || !exists(path.join(dir, 'snapshot.json'))) {
    throw new Error(`Snapshot not found: ${id}`);
  }
  const data = path.join(dir, 'data');
  if (!exists(path.join(data, 'manifest.json'))) {
    throw new Error(`Snapshot is missing manifest.json: ${id}`);
  }
  // Protect the target snapshot while creating the pre-recovery backup.
  const safety = createSnapshot(root, 'before-recover', { protectId: id });
  for (const name of ['skills']) {
    removePath(path.join(root, name));
    if (exists(path.join(data, name))) copyTree(path.join(data, name), path.join(root, name));
  }
  for (const name of ['manifest.json', 'index.json', 'catalog.md']) {
    if (exists(path.join(data, name))) fs.copyFileSync(path.join(data, name), path.join(root, name));
  }
  if (!opts.silent) {
    log(`Restored snapshot ${id}. Safety backup: ${safety}`);
  }
  return { snapshot: id, safety };
}

module.exports = { listSnapshots, createSnapshot, recoverSnapshot };
