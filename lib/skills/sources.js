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
  normalizedLinkTarget,
  redactCredentials,
  getHome
} = require('./util');
const {
  readSkillMetadata,
  RESERVED_IDS,
  loadManifest,
  saveManifest,
  loadState,
  saveState,
  vaultPaths,
  ensureVault,
  skillSize
} = require('./vault');
const { auditSkill } = require('./audit');
const { buildIndex } = require('./catalog');
const skillspector = require('./skillspector');
const cliBundle = require('./cli-bundle');

function installAndVerify(stagedDir, destination, id, expectedDir) {
  const entries = cliBundle.detectCliEntries(destination);
  const shims = cliBundle.installCliShims(id, destination, entries);
  const verification = cliBundle.verifyInstalledSkill(destination, {
    id,
    expectedHash: hashDirectory(expectedDir || stagedDir),
    entries,
    shims
  });
  return { entries, shims, verification };
}

function verificationFailureMessage(id, verification) {
  const fails = verification.checks
    .filter((c) => c.status === 'fail')
    .map((c) => `  FAIL ${c.code}: ${c.message}`)
    .join('\n');
  return `Post-install verification failed for ${id} — install rolled back:\n${fails}`;
}

function publicScan(scan) {
  if (!scan) return null;
  return {
    tier: scan.tier,
    recommendation: scan.recommendation || null,
    score: scan.score !== undefined ? scan.score : null,
    severity: scan.severity || null,
    reasons: scan.reasons || [],
    findings: scan.findings || [],
    reportPath: scan.reportPath || null,
    missing: Boolean(scan.missing),
    skipped: Boolean(scan.skipped),
    guidance: scan.guidance || null
  };
}

function runGate(dir, root, id, flags, applying) {
  const baseline = skillspector.findBaseline(root, { baseline: flags.baseline, scopeDir: flags.toDir || null });
  return skillspector.scanStagedSkill(dir, {
    applying,
    confirmed: Boolean(flags.yes),
    skipScan: Boolean(flags.skipScan),
    baseline,
    root,
    id
  });
}

// Internal-audit gate for the staged install path (addSkill/updateSkill/
// updateNativeSkill). Throws listing every blocking high finding. Escaping
// symlinks (category 'symlink-escape') are waived only with explicit
// allowUnsafeLinks (CLI: --allow-unsafe-links with --yes); all other high
// findings always block. Returns the waived symlink-escape findings so the
// caller can record them in the scan record. The adoption path
// (vault.scanAndAdopt) does not use this gate: it preserves external links
// as pointers by design.
function enforceInternalAudit(auditResult, opts) {
  const o = opts || {};
  const findings = (auditResult && auditResult.findings) || [];
  const high = findings.filter((f) => f.severity === 'high');
  const blocking = o.allowUnsafeLinks ? high.filter((f) => f.category !== 'symlink-escape') : high;
  const waived = o.allowUnsafeLinks ? high.filter((f) => f.category === 'symlink-escape') : [];
  if (blocking.length) {
    const lines = blocking.map((f) => `  [high] ${f.file}:${f.line} ${f.category} — ${f.message}`);
    let hint = '';
    if (!o.allowUnsafeLinks && blocking.some((f) => f.category === 'symlink-escape')) {
      hint =
        '\nRe-run with --allow-unsafe-links --yes only if these links are intentional; they will be materialised and recorded.';
    }
    throw new Error(
      `Internal audit blocked install: ${blocking.length} high-severity finding(s):\n${lines.join('\n')}${hint}`
    );
  }
  return waived;
}

function attachUnsafeLinks(scanRecord, findings) {
  if (!scanRecord || !findings || !findings.length) return;
  const seen = new Set();
  const list = [];
  for (const f of findings) {
    const key = `${f.file}|${f.category}|${f.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ file: f.file, line: f.line, severity: f.severity, category: f.category, message: f.message });
  }
  if (list.length) scanRecord.unsafeLinks = list;
}

function scanRecordFor(root, scan) {
  const rec = skillspector.scanRecord(scan);
  if (rec && rec.report && path.isAbsolute(rec.report)) {
    const rel = path.relative(root, rec.report);
    if (rel && !rel.startsWith('..')) rec.report = rel.split(path.sep).join('/');
  }
  return rec;
}

function tempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), `quorum-skills-${prefix}-`));
}

function isGitUrl(source) {
  return /^(https?:\/\/|git@|ssh:\/\/|git:\/\/|file:\/\/)/i.test(source) || /\.git(#.*)?$/i.test(source);
}

function looksLikeRef(suffix) {
  return /^v?\d+\.\d+(\.\d+)?([\-+].*)?$/i.test(suffix) || /^[0-9a-f]{7,40}$/i.test(suffix);
}

function githubUrl(owner, repo) {
  const prefix = (process.env.QUORUM_GITHUB_URL_PREFIX || '').replace(/\/+$/, '');
  // shortcut: QUORUM_GITHUB_URL_PREFIX enables mirrors/offline GitHub stand-ins; default is github.com.
  return prefix ? `${prefix}/${owner}/${repo}.git` : `https://github.com/${owner}/${repo}.git`;
}

// Vercel `skills add` source parity: owner/repo@skill, owner/repo@ref (with
// --skill), github:owner/repo@skill, and github.com tree/blob deep links.
// Returns null for local paths and full git URLs (handled as before).
function parseSkillSource(source, opts) {
  const flags = opts || {};
  const src = String(source == null ? '' : source).trim();
  const tree = /^https?:\/\/github\.com\/([^/\s]+)\/([^/\s]+?)(?:\.git)?\/(?:tree|blob)\/([^/\s]+)\/(.+)$/.exec(src);
  if (tree) return { url: githubUrl(tree[1], tree[2]), ref: tree[3], path: tree[4].replace(/\/+$/, '') };
  const short = /^(?:github:)?([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:@([^\s/@]+))?$/.exec(src);
  if (short && !src.startsWith('.') && !src.includes('\\')) {
    const out = { url: githubUrl(short[1], short[2]) };
    const suffix = short[3];
    if (suffix) {
      if (flags.skill || looksLikeRef(suffix)) out.ref = suffix;
      else out.skill = suffix;
    }
    return out;
  }
  return null;
}

function globMatch(pattern, value) {
  const re = new RegExp(
    `^${String(pattern)
      .split('*')
      .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('.*')}$`,
    'i'
  );
  return re.test(String(value));
}

function runGit(args, cwd) {
  const res = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 120000 });
  if (res.error) {
    const err = new Error(`git is required for git sources: ${res.error.message}`);
    err.code = 'GIT_MISSING';
    throw err;
  }
  if (res.status !== 0) {
    throw new Error(
      `git ${args[0]} failed: ${redactCredentials(normalizeText(res.stderr || res.stdout || `exit ${res.status}`)).slice(0, 400)}`
    );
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
      if (exists(path.join(candidate, 'SKILL.md')))
        return { dir: candidate, flatFile: null, id: path.basename(candidate) };
      throw new Error(`No SKILL.md at --path ${flags.path}`);
    }
    if (/\.md$/i.test(candidate))
      return { dir: null, flatFile: candidate, id: path.basename(candidate).replace(/\.md$/i, '') };
    throw new Error(`--path is not a skill directory or Markdown file: ${flags.path}`);
  }
  if (!fs.statSync(base).isDirectory()) {
    if (/\.md$/i.test(base)) return { dir: null, flatFile: base, id: path.basename(base).replace(/\.md$/i, '') };
    throw new Error(`Source is not a skill directory or Markdown file: ${base}`);
  }
  if (exists(path.join(base, 'SKILL.md'))) return { dir: base, flatFile: null, id: path.basename(base) };
  const isDirEntry = (full, e) =>
    e.isDirectory() || (e.isSymbolicLink() && fs.existsSync(full) && fs.statSync(full).isDirectory());
  const topLevel = fs
    .readdirSync(base, { withFileTypes: true })
    .filter((e) => isDirEntry(path.join(base, e.name), e))
    .map((e) => e.name)
    .filter((name) => !name.startsWith('.') && name !== 'node_modules')
    .sort();
  // Depth 1 (<name>/SKILL.md) plus depth 2 containers (<group>/<name>/SKILL.md,
  // the vercel-labs/skills monorepo layout: skills/find-skills/...).
  const candidates = [];
  for (const name of topLevel) {
    const dir = path.join(base, name);
    if (exists(path.join(dir, 'SKILL.md'))) candidates.push({ id: name, dir });
    else {
      for (const child of fs
        .readdirSync(dir, { withFileTypes: true })
        .filter((e) => isDirEntry(path.join(dir, e.name), e))) {
        if (child.name.startsWith('.') || child.name === 'node_modules') continue;
        const childDir = path.join(dir, child.name);
        if (exists(path.join(childDir, 'SKILL.md'))) candidates.push({ id: child.name, dir: childDir });
      }
    }
  }
  candidates.sort((a, b) => a.dir.localeCompare(b.dir));
  if (!candidates.length) throw new Error(`No SKILL.md found in ${base}`);
  if (candidates.length === 1) return { dir: candidates[0].dir, flatFile: null, id: candidates[0].id };
  if (flags.skill) {
    const exact = candidates.find(
      (c) => c.id === flags.skill || c.id.toLowerCase() === String(flags.skill).toLowerCase()
    );
    if (exact) return { dir: exact.dir, flatFile: null, id: exact.id };
    const globbed = candidates.filter((c) => globMatch(flags.skill, c.id));
    if (globbed.length === 1) return { dir: globbed[0].dir, flatFile: null, id: globbed[0].id };
    if (globbed.length > 1)
      throw new Error(
        `Skill pattern '${flags.skill}' matches multiple skills; install one at a time. Matches: ${globbed.map((c) => c.id).join(', ')}`
      );
    throw new Error(`Skill '${flags.skill}' not found. Available: ${candidates.map((c) => c.id).join(', ')}`);
  }
  throw new Error(
    `Source contains multiple skills; select one with --skill ID. Available: ${candidates.map((c) => c.id).join(', ')}`
  );
}

// Reject git operands that could be read as options/transports by git itself
// (leading-dash values, ext:: transports, refspec colons, -c/--upload-pack
// smuggled as a ref). All git spawns here are argv-form (no shell), so this
// closes the option/transport injection surface at the operand boundary.
function validateGitOperands(location, ref) {
  const loc = String(location == null ? '' : location);
  if (!loc || loc.startsWith('-') || /^[a-z][a-z0-9+.-]*::/i.test(loc)) {
    throw new Error(`Refusing git source location: ${loc || '(empty)'}`);
  }
  if (ref) {
    const r = String(ref);
    if (!/^[A-Za-z0-9][A-Za-z0-9._\-/+]*$/.test(r) || r.includes('..')) {
      throw new Error(`Refusing git ref: ${r}`);
    }
  }
  return true;
}

// Clone a git source into a temp dir at ref (if any). Caller cleans up.
function cloneRepo(location, ref) {
  validateGitOperands(location, ref);
  const tmp = tempDir('git');
  let cloned = false;
  try {
    if (ref && !/^[0-9a-f]{7,40}$/i.test(ref)) {
      const r = spawnSync('git', ['clone', '--quiet', '--depth', '1', '--branch', ref, '--', location, tmp], {
        encoding: 'utf8',
        timeout: 180000
      });
      if (r.status === 0) cloned = true;
      else (removePath(tmp), fs.mkdirSync(tmp, { recursive: true }));
    }
    if (!cloned) {
      runGit(['clone', '--quiet', '--', location, tmp]);
      if (ref) {
        runGit(['fetch', '--quiet', 'origin', ref], tmp);
        runGit(['checkout', '--quiet', '--detach', ref], tmp);
      }
    }
    return {
      tmp,
      commit: runGit(['rev-parse', 'HEAD'], tmp),
      pinned: Boolean(ref && /^[0-9a-f]{7,40}$/i.test(ref)),
      cleanup: () => removePath(tmp)
    };
  } catch (err) {
    removePath(tmp);
    throw err;
  }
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
    const cloned = cloneRepo(location, ref);
    const tmp = cloned.tmp;
    try {
      const commit = cloned.commit;
      const pinned = cloned.pinned;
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
  const parsed = parseSkillSource(source, flags);
  const effectiveFlags = parsed
    ? { ...flags, skill: flags.skill || parsed.skill, ref: flags.ref || parsed.ref, path: flags.path || parsed.path }
    : flags;
  // Resolve relative local sources before any directory change is impossible
  // (we never chdir, but keep paths absolute for records).
  const chosen = chooseSkill(parsed ? parsed.url : source, effectiveFlags);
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
        copyTree(path.join(chosen.picked.dir, entry), path.join(dest, entry), {
          srcRoot: chosen.picked.dir,
          destRoot: dest
        });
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

// List skills available in a source (local dir or git/shorthand) without
// installing anything — the `skills add --list` parity surface.
function listSourceSkills(source, opts) {
  const flags = opts || {};
  const parsed = parseSkillSource(source, flags);
  const effective = parsed
    ? { ...flags, skill: flags.skill || parsed.skill, ref: flags.ref || parsed.ref, path: flags.path || parsed.path }
    : flags;
  const location = parsed ? parsed.url : source;
  let base = null;
  let cleanup = () => {};
  if (isGitUrl(location)) {
    const hash = /^(https?:\/\/.*?)#([^#]+)$/.exec(location);
    const cloned = cloneRepo(hash ? hash[1] : location, effective.ref || (hash ? hash[2] : null));
    base = cloned.tmp;
    cleanup = cloned.cleanup;
  } else {
    base = path.resolve(location);
    if (!exists(base)) throw new Error(`Source not found: ${source}`);
  }
  try {
    if (effective.path) base = path.join(base, effective.path);
    if (!fs.statSync(base).isDirectory()) {
      if (/\.md$/i.test(base)) {
        const meta = readSkillMetadata(base, false);
        return [
          {
            id: path.basename(base).replace(/\.md$/i, ''),
            name: meta.name || '',
            description: meta.description || '',
            path: base
          }
        ];
      }
      throw new Error(`Source is not a skill directory or Markdown file: ${source}`);
    }
    if (exists(path.join(base, 'SKILL.md')) && !effective.path) {
      const meta = readSkillMetadata(base, false);
      return [{ id: path.basename(base), name: meta.name || '', description: meta.description || '', path: '.' }];
    }
    const out = [];
    for (const entry of walkFiles(base)) {
      if (entry.type !== 'file' || path.basename(entry.path) !== 'SKILL.md') continue;
      const parts = entry.path.split(path.sep);
      if (parts.some((p) => p === '.git' || p === 'node_modules' || p.startsWith('.'))) continue;
      const dir = path.join(base, path.dirname(entry.path));
      const meta = readSkillMetadata(dir, false);
      out.push({
        id: path.basename(dir),
        name: meta.name || '',
        description: meta.description || '',
        path: path.dirname(entry.path).split(path.sep).join('/')
      });
    }
    out.sort((a, b) => a.path.localeCompare(b.path));
    return out;
  } finally {
    cleanup();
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
    const keepDir = flags.keepDir || (flags.keep ? loadManifest(root).nativeKeepDir || null : null);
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
    const confirmed = Boolean(flags.yes) && !flags.dryRun;
    const scan = runGate(staged.stageDir, root, id, flags, confirmed);
    preview.scan = publicScan(scan);
    preview.cliEntries = cliBundle
      .detectCliEntries(staged.stageDir)
      .map((e) => ({ name: e.name, kind: e.kind, file: e.file }));
    if (!confirmed) {
      return { preview, dryRun: true, scan: preview.scan };
    }
    skillspector.enforceGate(scan, { confirmed: true });
    const waivedLinks = enforceInternalAudit(staged.audit, { allowUnsafeLinks: Boolean(flags.allowUnsafeLinks) });
    const copyOpts = { materializeUnsafeLinks: waivedLinks.length > 0 };
    const scanRecord = scanRecordFor(root, scan);
    attachUnsafeLinks(scanRecord, waivedLinks);
    ensureVault(root);
    if (toDir) {
      if (exists(destination)) throw new Error(`Native skill directory already exists: ${destination}`);
      ensureDir(toDir);
      copyTree(staged.stageDir, destination, copyOpts);
      const installed = installAndVerify(
        staged.stageDir,
        destination,
        id,
        waivedLinks.length ? destination : staged.stageDir
      );
      if (!installed.verification.ok) {
        cliBundle.removeCliShims(id);
        removePath(destination);
        throw new Error(verificationFailureMessage(id, installed.verification));
      }
      const state = loadState(root);
      state.nativeSources = state.nativeSources || {};
      state.nativeSources[id] = {
        source: staged.source,
        path: destination,
        installedAt: new Date().toISOString(),
        scan: scanRecord,
        cli: installed.shims,
        verification: cliBundle.verificationSummary(installed.verification)
      };
      saveState(root, state);
      return {
        preview,
        dryRun: false,
        kept: destination,
        scan: preview.scan,
        cliEntries: installed.shims,
        verification: installed.verification
      };
    }
    const manifest = loadManifest(root);
    if (flags.keep) {
      const nativeDir = path.join(resolvedKeepDir, id);
      if (exists(nativeDir)) throw new Error(`Native skill directory already exists: ${nativeDir}`);
      ensureDir(path.dirname(nativeDir));
      copyTree(staged.stageDir, nativeDir, copyOpts);
      const installedKeep = installAndVerify(
        staged.stageDir,
        nativeDir,
        id,
        waivedLinks.length ? nativeDir : staged.stageDir
      );
      if (!installedKeep.verification.ok) {
        cliBundle.removeCliShims(id);
        removePath(nativeDir);
        throw new Error(verificationFailureMessage(id, installedKeep.verification));
      }
      if (!manifest.keep.some((k) => k.toLowerCase() === id.toLowerCase())) manifest.keep.push(id);
      saveManifest(root, manifest);
      const keepState = loadState(root);
      keepState.nativeSources = keepState.nativeSources || {};
      keepState.nativeSources[id] = {
        source: staged.source,
        path: nativeDir,
        installedAt: new Date().toISOString(),
        scan: scanRecord,
        cli: installedKeep.shims,
        verification: cliBundle.verificationSummary(installedKeep.verification)
      };
      saveState(root, keepState);
      buildIndex(root, { silent: true });
      return {
        preview,
        dryRun: false,
        kept: nativeDir,
        scan: preview.scan,
        cliEntries: installedKeep.shims,
        verification: installedKeep.verification
      };
    }
    if (manifest.entries[id] || exists(path.join(p.skills, id))) {
      throw new Error(`Skill already exists in vault: ${id}. Use update or remove/--accept-incoming.`);
    }
    const { createSnapshot } = require('./backup');
    const snapshot = createSnapshot(root, `add-${id}`);
    ensureDir(p.skills);
    // Copy into vault then delete the staging folder so the cleanup path stays simple.
    copyTree(staged.stageDir, path.join(p.skills, id), copyOpts);
    const installedVault = installAndVerify(
      staged.stageDir,
      path.join(p.skills, id),
      id,
      waivedLinks.length ? path.join(p.skills, id) : staged.stageDir
    );
    if (!installedVault.verification.ok) {
      cliBundle.removeCliShims(id);
      removePath(path.join(p.skills, id));
      throw new Error(verificationFailureMessage(id, installedVault.verification));
    }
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
      scan: scanRecord,
      cli: installedVault.shims,
      verification: cliBundle.verificationSummary(installedVault.verification),
      origin: {
        path: staged.source.type === 'local' ? staged.source.path : null,
        type: staged.source.type,
        host: 'manual'
      },
      source: staged.source
    };
    saveManifest(root, manifest);
    buildIndex(root, { silent: true });
    return {
      preview,
      dryRun: false,
      snapshot,
      scan: preview.scan,
      cliEntries: installedVault.shims,
      verification: installedVault.verification
    };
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
    throw new Error(
      `Skill ${id} is not git-sourced; explicit local updates are not supported. Remove and re-add instead.`
    );
  }
  if (entry.source.pinned) {
    return {
      id,
      status: 'pinned',
      message: `Skill ${id} is pinned to commit ${entry.source.commit}; edit --ref to move it.`
    };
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
    const willApply = !(flags.check || flags.dryRun || !flags.yes || upToDate);
    const scan = runGate(staged.stageDir, root, id, flags, willApply);
    result.scan = publicScan(scan);
    if (!willApply) {
      return { ...result, dryRun: true };
    }
    skillspector.enforceGate(scan, { confirmed: true });
    const waivedLinks = enforceInternalAudit(staged.audit, { allowUnsafeLinks: Boolean(flags.allowUnsafeLinks) });
    const { createSnapshot } = require('./backup');
    const snapshot = createSnapshot(root, `update-${id}`);
    removePath(vaultDir);
    copyTree(staged.stageDir, vaultDir, { materializeUnsafeLinks: waivedLinks.length > 0 });
    const installedUpdate = installAndVerify(
      staged.stageDir,
      vaultDir,
      id,
      waivedLinks.length ? vaultDir : staged.stageDir
    );
    if (!installedUpdate.verification.ok) {
      cliBundle.removeCliShims(id);
      const { recoverSnapshot } = require('./backup');
      try {
        recoverSnapshot(root, snapshot, { silent: true });
      } catch (_) {
        /* keep the error below primary */
      }
      throw new Error(verificationFailureMessage(id, installedUpdate.verification));
    }
    const now = new Date().toISOString();
    entry.name = normalizeText(staged.meta.name || id);
    entry.description = staged.meta.description;
    entry.headings = staged.meta.headings;
    entry.hash = hashDirectory(vaultDir);
    entry.size = skillSize(vaultDir);
    entry.updatedAt = now;
    entry.scan = scanRecordFor(root, scan);
    attachUnsafeLinks(entry.scan, waivedLinks);
    entry.cli = installedUpdate.shims;
    entry.verification = cliBundle.verificationSummary(installedUpdate.verification);
    entry.origin = { ...(entry.origin || {}), type: 'git' };
    entry.source = { ...entry.source, ...staged.source, url: entry.source.url, ref: entry.source.ref, pinned: false };
    saveManifest(root, manifest);
    buildIndex(root, { silent: true });
    return {
      ...result,
      status: 'updated',
      dryRun: false,
      snapshot,
      cliEntries: installedUpdate.shims,
      verification: installedUpdate.verification
    };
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
    throw new Error(
      `Skill ${id} is not git-sourced; explicit local updates are not supported. Remove and re-add instead.`
    );
  }
  if (record.source.pinned) {
    return {
      id,
      status: 'pinned',
      message: `Skill ${id} is pinned to commit ${record.source.commit}; edit --ref to move it.`
    };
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
    const willApply = !(flags.check || flags.dryRun || !flags.yes || upToDate);
    const scan = runGate(staged.stageDir, root, id, flags, willApply);
    result.scan = publicScan(scan);
    if (!willApply) {
      return { ...result, dryRun: true };
    }
    skillspector.enforceGate(scan, { confirmed: true });
    const waivedLinks = enforceInternalAudit(staged.audit, { allowUnsafeLinks: Boolean(flags.allowUnsafeLinks) });
    const backupDir = path.join(root, 'backups', 'native-files');
    ensureDir(backupDir);
    const stamp = new Date()
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d+Z$/, 'Z');
    const backup = path.join(backupDir, `${stamp}-${crypto.randomBytes(3).toString('hex')}-${id}`);
    copyTree(targetDir, backup);
    removePath(targetDir);
    copyTree(staged.stageDir, targetDir, { materializeUnsafeLinks: waivedLinks.length > 0 });
    const installedNative = installAndVerify(
      staged.stageDir,
      targetDir,
      id,
      waivedLinks.length ? targetDir : staged.stageDir
    );
    if (!installedNative.verification.ok) {
      cliBundle.removeCliShims(id);
      removePath(targetDir);
      copyTree(backup, targetDir);
      throw new Error(verificationFailureMessage(id, installedNative.verification));
    }
    state.nativeSources[id] = {
      ...record,
      source: { ...record.source, ...staged.source, url: record.source.url, ref: record.source.ref, pinned: false },
      scan: scanRecordFor(root, scan),
      cli: installedNative.shims,
      verification: cliBundle.verificationSummary(installedNative.verification),
      updatedAt: new Date().toISOString()
    };
    attachUnsafeLinks(state.nativeSources[id].scan, waivedLinks);
    saveState(root, state);
    return {
      ...result,
      status: 'updated',
      dryRun: false,
      snapshot: backup,
      backup,
      cliEntries: installedNative.shims,
      verification: installedNative.verification
    };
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

module.exports = {
  parseSkillSource,
  stageSkill,
  listSourceSkills,
  addSkill,
  updateSkill,
  updateNativeSkill,
  listChanged,
  enforceInternalAudit,
  validateGitOperands
};
