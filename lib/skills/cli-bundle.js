// quorum-skills-runtime:owned
'use strict';

// CLI bundles shipped inside skills + post-install verification.
//
// A skill may carry executable entrypoints (conventional `bin/` directory
// and/or `package.json` `bin`). Installing a skill also installs those CLIs
// as managed shims under `<quorum-home>/bin/skills/<skill-id>/`, and the
// routing block tells the agent to call the shim when the skill applies —
// the same deterministic channel skills themselves use (instructions), with
// absolute paths so PATH setup is never required. Skill code is never
// executed by the manager: verification is structural (presence, hash,
// frontmatter) plus syntax checks only.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { parseFrontmatter } = require('./frontmatter');
const { hasTriggerLanguage } = require('./descriptions');
const {
  atomicWrite,
  ensureDir,
  exists,
  getQuorumHome,
  hashDirectory,
  redactCredentials,
  removePath,
  walkFiles
} = require('./util');

function pathKey(p) {
  const resolved = path.resolve(String(p));
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

const EXT_KINDS = [
  ['.js', 'node'],
  ['.mjs', 'node'],
  ['.cjs', 'node'],
  ['.py', 'python'],
  ['.sh', 'shell'],
  ['.ps1', 'powershell'],
  ['.exe', 'native'],
  ['.com', 'native'],
  ['.bat', 'native'],
  ['.cmd', 'native']
];

function kindOf(file) {
  const lower = String(file).toLowerCase();
  for (const [ext, kind] of EXT_KINDS) if (lower.endsWith(ext)) return kind;
  return 'native';
}

function cliNameOf(file) {
  const base = path.basename(file);
  const lower = base.toLowerCase();
  for (const [ext] of EXT_KINDS) if (lower.endsWith(ext)) return base.slice(0, -ext.length);
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(0, dot) : base;
}

// Detect CLI entrypoints declared by a skill directory: everything under
// bin/ plus package.json "bin". Deterministic order, deduped by file + name.
function detectCliEntries(dir) {
  const entries = [];
  if (!dir || !exists(dir)) return entries;
  const seenFiles = new Set();
  const seenNames = new Set();
  const push = (name, file, kind) => {
    const abs = path.resolve(file);
    const key = pathKey(abs);
    const clean = String(name || '').trim();
    if (!clean || seenFiles.has(key) || seenNames.has(clean.toLowerCase())) return;
    seenFiles.add(key);
    seenNames.add(clean.toLowerCase());
    entries.push({ name: clean, file: abs, kind: kind || kindOf(abs) });
  };
  const binDir = path.join(dir, 'bin');
  if (exists(binDir)) {
    let files = [];
    try {
      files = walkFiles(binDir).filter((f) => f.type === 'file');
    } catch (_) {
      files = [];
    }
    files.sort((a, b) => a.path.localeCompare(b.path));
    for (const f of files) push(cliNameOf(f.path), path.join(binDir, f.path));
  }
  const pkgFile = path.join(dir, 'package.json');
  if (exists(pkgFile)) {
    let pkg = null;
    try {
      pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
    } catch (_) {
      pkg = null;
    }
    if (pkg && pkg.bin) {
      if (typeof pkg.bin === 'string') {
        const rawName = String(pkg.name || path.basename(dir)).replace(/^@[^/]+\//, '');
        push(rawName, path.join(dir, pkg.bin));
      } else if (typeof pkg.bin === 'object') {
        for (const name of Object.keys(pkg.bin).sort()) push(name, path.join(dir, String(pkg.bin[name])));
      }
    }
  }
  return entries.sort((a, b) => a.name.localeCompare(b.name));
}

function defaultBinRoot() {
  return path.join(getQuorumHome(), 'bin', 'skills');
}

function shimFileName(name, kind) {
  const safe = String(name).replace(/[^\w.-]+/g, '-');
  if (process.platform === 'win32') return kind === 'native' && /\.(exe|com)$/i.test(safe) ? safe : `${safe}.cmd`;
  return safe;
}

function escapeQuoted(p) {
  const s = String(p);
  if (process.platform === 'win32') return s.replace(/%/g, '%%').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/`/g, '\\`');
}

function shimContent(entry) {
  const target = escapeQuoted(entry.file);
  if (process.platform === 'win32') {
    const eol = '\r\n';
    switch (entry.kind) {
      case 'node':
        return `@echo off${eol}node "${target}" %*${eol}`;
      case 'python':
        return `@echo off${eol}python "${target}" %*${eol}`;
      case 'shell':
        return `@echo off${eol}bash "${target}" %*${eol}`;
      case 'powershell':
        return `@echo off${eol}powershell -ExecutionPolicy Bypass -File "${target}" %*${eol}`;
      default:
        return `@echo off${eol}"${target}" %*${eol}`;
    }
  }
  const runner = { node: 'node', python: 'python3', shell: 'bash', powershell: 'powershell' }[entry.kind];
  if (runner) return `#!/bin/sh\nexec ${runner} "${target}" "$@"\n`;
  return `#!/bin/sh\nexec "${target}" "$@"\n`;
}

// Install shims for a skill's CLI entries into binRoot/<skillId>/.
// Replaces any previous shim set for that skill. Returns installed entries:
// [{ name, kind, target (installed skill file), shim (absolute) }].
function installCliShims(skillId, installedDir, entries, binRoot) {
  const root = binRoot || defaultBinRoot();
  const dir = path.join(root, String(skillId).replace(/[^\w.-]+/g, '-'));
  removePath(dir);
  const installed = [];
  for (const entry of entries || []) {
    const target = path.isAbsolute(entry.file) ? entry.file : path.join(installedDir, entry.file);
    const shimName = shimFileName(entry.name, entry.kind);
    const shim = path.join(dir, shimName);
    ensureDir(dir);
    atomicWrite(shim, shimContent({ ...entry, file: target }));
    if (process.platform !== 'win32') {
      try {
        fs.chmodSync(shim, 0o755);
      } catch (_) {
        /* ignore */
      }
    }
    installed.push({ name: entry.name, kind: entry.kind, target, shim });
  }
  return installed;
}

function removeCliShims(skillId, binRoot) {
  const root = binRoot || defaultBinRoot();
  removePath(path.join(root, String(skillId).replace(/[^\w.-]+/g, '-')));
}

function syntaxCheck(entry, baseDir) {
  const file = path.resolve(entry.file);
  if (baseDir) {
    const rel = path.relative(path.resolve(baseDir), file);
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      return { status: 'warn', message: 'entry outside the skill directory; syntax not checked' };
    }
  }
  const run = (cmd, args) => {
    // codeql[js/shell-command-injection-from-environment] Fixed interpreter commands (node/python/bash) with shell:false; the file argument is confined to the skill directory by the baseDir guard above and is only syntax-checked, never executed.
    const res = spawnSync(cmd, args, { encoding: 'utf8', timeout: 15000, shell: false });
    if (res.error) return { status: 'warn', message: `${cmd} unavailable; syntax not checked` };
    return res.status === 0
      ? { status: 'ok', message: 'syntax ok' }
      : {
          status: 'warn',
          message: redactCredentials(String(res.stderr || res.stdout || 'syntax check failed').trim()).slice(0, 200)
        };
  };
  if (entry.kind === 'node') return run(process.execPath, ['--check', file]);
  if (entry.kind === 'python') {
    return run('python', [
      '-c',
      'import sys; compile(open(sys.argv[1], encoding="utf-8").read(), sys.argv[1], "exec")',
      file
    ]);
  }
  if (entry.kind === 'shell') return run('bash', ['-n', file]);
  return { status: 'ok', message: 'syntax not checked for this kind' };
}

// Structural verification of an installed skill directory. Hard failures
// (status 'fail') mean the install is not perfect: missing/corrupt skill
// file, hash mismatch vs expected, missing declared CLI entry or shim.
// Warnings (weak description, name mismatch, CLI syntax) do not fail.
function verifyInstalledSkill(dir, opts) {
  const o = opts || {};
  const checks = [];
  const add = (code, status, message) => checks.push({ code, status, message });
  if (!dir || !exists(dir)) {
    add('install.missing', 'fail', `installed skill directory is missing: ${dir}`);
    return { ok: false, checks };
  }
  add('install.exists', 'ok', `installed at ${dir}`);
  const skillFile = o.skillFile || path.join(dir, 'SKILL.md');
  if (!exists(skillFile)) {
    add('skill.missing', 'fail', `SKILL.md is missing: ${skillFile}`);
  } else {
    let text = '';
    try {
      text = fs.readFileSync(skillFile, 'utf8');
    } catch (err) {
      add('skill.unreadable', 'fail', `cannot read SKILL.md: ${err.message}`);
    }
    if (text) {
      const parsed = parseFrontmatter(text);
      if (!parsed.hasFrontmatter) add('frontmatter.invalid', 'fail', 'SKILL.md has no YAML frontmatter');
      else add('frontmatter.ok', 'ok', 'frontmatter parses');
      const description = String(parsed.data.description || '').trim();
      if (!description) add('description.missing', 'fail', 'frontmatter description is missing');
      else if (description.length > 1024)
        add('description.too-long', 'fail', `description is ${description.length} chars (host max 1024)`);
      else add('description.ok', 'ok', 'description present and within host limits');
      if (description && !hasTriggerLanguage(description))
        add('description.triggers', 'warn', 'description lacks trigger language (Use when …)');
      const name = String(parsed.data.name || '').trim();
      if (o.id && name && name.toLowerCase() !== String(o.id).toLowerCase()) {
        add('description.name', 'warn', `frontmatter name '${name}' does not match installed id '${o.id}'`);
      }
    }
  }
  if (o.expectedHash) {
    let actual = null;
    try {
      actual = hashDirectory(dir);
    } catch (_) {
      actual = null;
    }
    if (actual === o.expectedHash)
      add('install.hash', 'ok', 'installed tree matches the staged copy byte-for-byte (hash)');
    else add('install.hash', 'fail', 'installed tree hash differs from the staged copy');
  }
  const entries = o.entries !== undefined ? o.entries : detectCliEntries(dir);
  for (const entry of entries) {
    const file = path.isAbsolute(entry.file) ? entry.file : path.join(dir, entry.file);
    if (!exists(file)) {
      add('cli.missing', 'fail', `declared CLI entry '${entry.name}' is missing: ${file}`);
      continue;
    }
    add('cli.exists', 'ok', `CLI '${entry.name}' present`);
    const syntax = syntaxCheck({ ...entry, file }, dir);
    add('cli.syntax', syntax.status, `CLI '${entry.name}': ${syntax.message}`);
  }
  for (const shim of o.shims || []) {
    const shimPath = typeof shim === 'string' ? shim : shim.shim;
    if (shimPath && exists(shimPath)) add('cli.shim', 'ok', `CLI shim installed: ${shimPath}`);
    else if (shimPath) add('cli.shim', 'fail', `CLI shim is missing: ${shimPath}`);
  }
  return { ok: !checks.some((c) => c.status === 'fail'), checks };
}

function verificationSummary(verification) {
  if (!verification) return null;
  const warnings = verification.checks.filter((c) => c.status === 'warn').map((c) => c.code);
  return {
    ok: verification.ok,
    at: new Date().toISOString(),
    checks: verification.checks.length,
    warnings
  };
}

function formatVerification(verification) {
  if (!verification) return '';
  const passed = verification.checks.filter((c) => c.status === 'ok').length;
  const warnings = verification.checks.filter((c) => c.status === 'warn');
  const failures = verification.checks.filter((c) => c.status === 'fail');
  const lines = [
    `  verify: ${verification.ok ? 'ok' : 'FAILED'} — ${passed} check(s) passed, ${warnings.length} warning(s), ${failures.length} failure(s)`
  ];
  for (const w of warnings) lines.push(`    warn ${w.code}: ${w.message}`);
  for (const f of failures) lines.push(`    FAIL ${f.code}: ${f.message}`);
  return lines.join('\n');
}

module.exports = {
  detectCliEntries,
  installCliShims,
  removeCliShims,
  verifyInstalledSkill,
  verificationSummary,
  formatVerification
};
