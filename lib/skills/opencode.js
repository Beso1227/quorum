// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const path = require('path');
const {
  getHome,
  getVaultRoot,
  getTemplateRoot,
  ensureDir,
  exists,
  readJson,
  atomicWrite,
  sha256,
  copyTree,
  removePath,
  log,
  warn
} = require('./util');
const { opencodePaths, genericPaths } = require('./hosts');
const { loadState, saveState, ensureVault } = require('./vault');

const MANAGER_MARKER = '<!-- quorum-skill-manager:owned -->';
const AGENT_MARKER = '<!-- quorum-skill-router-agent:owned -->';
const PLUGIN_MARKER = '// quorum-skill-router-plugin:owned';
const RULEFILE_MARKER = '<!-- quorum-skill-manager-owned -->';
const BLOCK_BEGIN = '<!-- quorum-skill-manager:begin -->';
const BLOCK_END = '<!-- quorum-skill-manager:end -->';

function template(rel) {
  const file = path.join(getTemplateRoot(), rel);
  return fs.readFileSync(file, 'utf8');
}

function renderRules(routerMethod) {
  const text = template(path.join('shared', 'rules.md'))
    .replace(/<!--\s*quorum-rules:owned\s*-->\r?\n?/g, '')
    .trimEnd();
  return text.replace('{{ROUTER_METHOD}}', routerMethod);
}

function validateRouterModel(model) {
  if (model == null || model === '') return null;
  const value = String(model).trim();
  if (!/^[A-Za-z0-9._-]+\/[A-Za-z0-9._:/#-]+$/.test(value)) {
    throw new Error(`Router model must look like provider/model (optional #variant): ${model}`);
  }
  return value;
}

function renderRouterAgent(model) {
  let text = template(path.join('opencode', 'router-agent.md'));
  const value = validateRouterModel(model);
  if (value) {
    if (!text.includes('\nmode: subagent\n')) throw new Error('Router template missing mode field');
    text = text.replace('\nmode: subagent\n', `\nmode: subagent\nmodel: ${value}\n`);
  }
  return text;
}

function managerSkillContent() {
  return template(path.join('shared', 'manager-skill', 'SKILL.md'));
}

function pluginContent() {
  return template(path.join('opencode', 'plugin.js'));
}

function backupHostFile(root, file) {
  if (!exists(file)) return null;
  const dir = path.join(root, 'backups', 'host-files');
  ensureDir(dir);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const dest = path.join(dir, `${stamp}-${path.basename(file)}`);
  try { copyTree(file, dest); } catch (_) { /* ignore backup failure? no */ }
  return dest;
}

function checkOwned(file, marker) {
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes(marker)) {
    throw new Error(`Refusing to overwrite unrelated file (missing ownership marker): ${file}`);
  }
  return text;
}

function writeOwned(root, file, content, marker, record) {
  ensureDir(path.dirname(file));
  if (exists(file)) {
    const old = checkOwned(file, marker);
    if (sha256(old) === sha256(content)) {
      if (record) { record.path = file; record.hash = sha256(content); }
      return false;
    }
    backupHostFile(root, file);
  }
  atomicWrite(file, content);
  if (record) { record.path = file; record.hash = sha256(content); }
  return true;
}

function disabledPathFor(file) {
  return `${file}.quorum-disabled`;
}

function defaultOpenCodeRecords(paths, state) {
  const host = state.hosts.opencode || {};
  return host.files || {
    managerSkill: { path: paths.managerSkillFile, hash: null },
    routerAgent: { path: paths.routerAgentFile, hash: null },
    plugin: { path: paths.pluginFile, hash: null }
  };
}

function installOpenCodeBundle(root, options) {
  const opts = options || {};
  const state = loadState(root);
  const p = opencodePaths(opts.home || getHome());
  ensureVault(root);
  const model = opts.routerModel !== undefined ? validateRouterModel(opts.routerModel) : validateRouterModel(state.routerModel);
  if (opts.routerModel !== undefined) state.routerModel = model;
  const files = {
    managerSkill: { path: p.managerSkillFile, hash: null },
    routerAgent: { path: p.routerAgentFile, hash: null },
    plugin: { path: p.pluginFile, hash: null }
  };
  const contents = {
    managerSkill: [managerSkillContent(), MANAGER_MARKER],
    routerAgent: [renderRouterAgent(model), AGENT_MARKER],
    plugin: [pluginContent(), PLUGIN_MARKER]
  };
  for (const key of Object.keys(files)) {
    const file = files[key].path;
    const disabled = disabledPathFor(file);
    if (exists(disabled)) {
      checkOwned(disabled, contents[key][1]);
      removePath(disabled);
    }
    writeOwned(root, file, contents[key][0], contents[key][1], files[key]);
  }
  state.autoDisabled = false;
  state.hosts.opencode = {
    enabled: true,
    installedAt: new Date().toISOString(),
    verification: 'unverified',
    files
  };
  saveState(root, state);
  return state.hosts.opencode;
}

function disableOpenCodeBundle(root) {
  const state = loadState(root);
  const host = state.hosts.opencode;
  if (!host) throw new Error('OpenCode skill bundle is not installed.');
  const p = opencodePaths();
  const contents = {
    managerSkill: [null, MANAGER_MARKER],
    routerAgent: [null, AGENT_MARKER],
    plugin: [null, PLUGIN_MARKER]
  };
  const files = defaultOpenCodeRecords(p, state);
  for (const key of Object.keys(contents)) {
    const rec = files[key] || { path: null };
    const active = rec.path || (key === 'managerSkill' ? p.managerSkillFile : key === 'routerAgent' ? p.routerAgentFile : p.pluginFile);
    rec.path = active;
    const disabled = disabledPathFor(active);
    if (exists(disabled)) {
      if (exists(active)) checkOwned(active, contents[key][1]);
      else continue;
    }
    if (exists(active)) {
      checkOwned(active, contents[key][1]);
      if (exists(disabled)) removePath(disabled);
      fs.renameSync(active, disabled);
      rec.disabledPath = disabled;
    }
  }
  host.enabled = false;
  host.files = files;
  state.autoDisabled = true;
  saveState(root, state);
  return host;
}

function enableOpenCodeBundle(root) {
  const state = loadState(root);
  const host = state.hosts.opencode;
  if (!host) throw new Error('OpenCode skill bundle is not installed. Run: quorum skills host install opencode --yes');
  const p = opencodePaths();
  const contents = {
    managerSkill: MANAGER_MARKER,
    routerAgent: AGENT_MARKER,
    plugin: PLUGIN_MARKER
  };
  const files = defaultOpenCodeRecords(p, state);
  for (const key of Object.keys(contents)) {
    const rec = files[key] || { path: null };
    const active = rec.path || (key === 'managerSkill' ? p.managerSkillFile : key === 'routerAgent' ? p.routerAgentFile : p.pluginFile);
    rec.path = active;
    const disabled = disabledPathFor(active);
    if (exists(disabled)) {
      checkOwned(disabled, contents[key]);
      if (exists(active)) {
        checkOwned(active, contents[key]);
        removePath(disabled);
      } else {
        fs.renameSync(disabled, active);
      }
      delete rec.disabledPath;
    } else if (!exists(active)) {
      throw new Error(`Owned OpenCode file is missing: ${active}`);
    } else {
      checkOwned(active, contents[key]);
    }
  }
  host.enabled = true;
  host.files = files;
  state.autoDisabled = false;
  saveState(root, state);
  return host;
}

function removeOpenCodeBundle(root) {
  const state = loadState(root);
  const host = state.hosts.opencode;
  if (!host) return { removed: [], skipped: [] };
  const removed = [];
  const skipped = [];
  const contents = {
    managerSkill: MANAGER_MARKER,
    routerAgent: AGENT_MARKER,
    plugin: PLUGIN_MARKER
  };
  const files = host.files || {};
  for (const key of Object.keys(contents)) {
    const rec = files[key];
    if (!rec || !rec.path) continue;
    for (const file of [rec.path, disabledPathFor(rec.path)]) {
      if (!exists(file)) continue;
      let text;
      try { text = fs.readFileSync(file, 'utf8'); } catch (_) { continue; }
      if (!text.includes(contents[key])) {
        skipped.push({ path: file, reason: 'missing ownership marker' });
        continue;
      }
      if (rec.hash && sha256(text) !== rec.hash) {
        skipped.push({ path: file, reason: 'modified owned file (hash differs)' });
        continue;
      }
      removePath(file);
      removed.push(file);
    }
  }
  const managerDir = path.dirname(opencodePaths().managerSkillFile);
  try { if (exists(managerDir) && !fs.readdirSync(managerDir).length) fs.rmdirSync(managerDir); } catch (_) { /* ignore */ }
  delete state.hosts.opencode;
  if (!state.hosts.opencode) state.autoDisabled = true;
  saveState(root, state);
  return { removed, skipped };
}

function opencodeStatus(root) {
  const state = loadState(root);
  const p = opencodePaths();
  const host = state.hosts.opencode || null;
  const files = host && host.files ? host.files : {
    managerSkill: { path: p.managerSkillFile },
    routerAgent: { path: p.routerAgentFile },
    plugin: { path: p.pluginFile }
  };
  const detail = {};
  for (const key of Object.keys(files)) {
    const file = files[key].path;
    const disabled = disabledPathFor(file);
    let present = false;
    let owned = false;
    let active = 'missing';
    const marker = key === 'managerSkill' ? MANAGER_MARKER : key === 'routerAgent' ? AGENT_MARKER : PLUGIN_MARKER;
    if (exists(file)) {
      present = true;
      try { owned = fs.readFileSync(file, 'utf8').includes(marker); } catch (_) { owned = false; }
      active = 'active';
    } else if (exists(disabled)) {
      present = true;
      try { owned = fs.readFileSync(disabled, 'utf8').includes(marker); } catch (_) { owned = false; }
      active = 'disabled';
    }
    detail[key] = { path: file, state: active, owned };
  }
  return {
    installed: Boolean(host),
    enabled: Boolean(host && host.enabled && !state.autoDisabled),
    autoDisabled: Boolean(state.autoDisabled),
    verification: host ? host.verification || 'unverified' : 'not-installed',
    routerModel: state.routerModel || null,
    files: detail
  };
}

function setRouterModel(root, model) {
  const value = validateRouterModel(model);
  const state = loadState(root);
  state.routerModel = value;
  const host = state.hosts.opencode;
  if (host && host.files && host.files.routerAgent) {
    const rec = host.files.routerAgent;
    const disabled = disabledPathFor(rec.path);
    const content = renderRouterAgent(value);
    if (exists(disabled) && !exists(rec.path)) {
      checkOwned(disabled, AGENT_MARKER);
      backupHostFile(root, disabled);
      atomicWrite(disabled, content);
      rec.hash = sha256(content);
    } else {
      writeOwned(root, rec.path, content, AGENT_MARKER, rec);
    }
  }
  saveState(root, state);
  return value;
}

// ---- generic explicit-location adapter -------------------------------------

function renderGenericRules() {
  const search = '`node ~/.quorum/bin/quorum-skills.js search "<short query>" --limit 5`';
  return renderRules(search);
}

function blockText() {
  return `${BLOCK_BEGIN}\n${renderGenericRules().trim()}\n${BLOCK_END}`;
}

function upsertBlock(text, block) {
  const begin = text.indexOf(BLOCK_BEGIN);
  const end = text.indexOf(BLOCK_END);
  if ((begin === -1) !== (end === -1)) {
    throw new Error('Instruction file has a damaged Quorum skill-manager marker block');
  }
  if (begin !== -1) {
    if (end < begin) throw new Error('Instruction file has a damaged Quorum skill-manager marker block');
    return text.slice(0, begin) + block + text.slice(end + BLOCK_END.length);
  }
  // One leading newline separates the block; one trailing newline ends it.
  // removeBlock strips exactly these bytes, restoring the original file.
  return `${text}${text ? '\n' : ''}${block}\n`;
}

function removeBlock(text) {
  const begin = text.indexOf(BLOCK_BEGIN);
  const end = text.indexOf(BLOCK_END);
  if (begin === -1 && end === -1) return { changed: false, text };
  if (begin === -1 || end === -1 || end < begin) {
    throw new Error('Instruction file has a damaged Quorum skill-manager marker block');
  }
  let before = text.slice(0, begin);
  let after = text.slice(end + BLOCK_END.length);
  if (after.startsWith('\n')) after = after.slice(1);
  if (before.endsWith('\n')) before = before.slice(0, -1);
  return { changed: true, text: before + after };
}

function applyGeneric(root, options, state) {
  const p = genericPaths(options);
  const files = {};
  if (p.managerSkillFile) {
    files.managerSkill = { path: p.managerSkillFile, hash: null };
    const disabled = disabledPathFor(p.managerSkillFile);
    if (exists(disabled)) {
      checkOwned(disabled, MANAGER_MARKER);
      removePath(disabled);
    }
    writeOwned(root, p.managerSkillFile, managerSkillContent(), MANAGER_MARKER, files.managerSkill);
  }
  if (p.ruleFile) {
    files.ruleFile = { path: p.ruleFile, hash: null };
    const disabled = disabledPathFor(p.ruleFile);
    const content = `${RULEFILE_MARKER}\n${renderGenericRules().trim()}\n`;
    if (exists(disabled)) {
      checkOwned(disabled, RULEFILE_MARKER);
      removePath(disabled);
    }
    writeOwned(root, p.ruleFile, content, RULEFILE_MARKER, files.ruleFile);
  }
  if (p.instructionsFile) {
    const block = blockText();
    let text = '';
    if (exists(p.instructionsFile)) {
      // Back up before the first insertion or update.
      const old = fs.readFileSync(p.instructionsFile, 'utf8');
      const applied = upsertBlock(old, block);
      if (applied !== old) {
        backupHostFile(root, p.instructionsFile);
        atomicWrite(p.instructionsFile, applied);
      } else {
        text = old;
      }
    } else {
      ensureDir(path.dirname(p.instructionsFile));
      atomicWrite(p.instructionsFile, `${block}\n`);
    }
    files.instructionsFile = { path: p.instructionsFile, blockHash: sha256(block) };
  }
  return files;
}

function installGenericBundle(root, options) {
  const opts = options || {};
  if (!opts.skillDir && !opts.instructionsFile && !opts.ruleFile) {
    throw new Error('Generic host install needs at least one of: --skill-dir, --instructions-file, --rule-file');
  }
  const state = loadState(root);
  ensureVault(root);
  const existing = state.hosts.generic;
  const merged = {
    skillDir: opts.skillDir !== undefined ? opts.skillDir : existing?.options?.skillDir || null,
    instructionsFile: opts.instructionsFile !== undefined ? opts.instructionsFile : existing?.options?.instructionsFile || null,
    ruleFile: opts.ruleFile !== undefined ? opts.ruleFile : existing?.options?.ruleFile || null
  };
  const files = applyGeneric(root, merged, state);
  state.hosts.generic = {
    enabled: true,
    installedAt: existing?.installedAt || new Date().toISOString(),
    verification: 'unverified',
    options: merged,
    files
  };
  saveState(root, state);
  return state.hosts.generic;
}

function disableGenericBundle(root) {
  const state = loadState(root);
  const host = state.hosts.generic;
  if (!host) throw new Error('Generic host bundle is not installed.');
  const files = host.files || {};
  for (const key of ['managerSkill', 'ruleFile']) {
    const rec = files[key];
    if (!rec || !rec.path) continue;
    const marker = key === 'managerSkill' ? MANAGER_MARKER : RULEFILE_MARKER;
    const disabled = disabledPathFor(rec.path);
    if (exists(rec.path)) {
      checkOwned(rec.path, marker);
      if (exists(disabled)) removePath(disabled);
      fs.renameSync(rec.path, disabled);
    }
  }
  for (const key of ['instructionsFile']) {
    const rec = files[key];
    if (!rec || !rec.path || !exists(rec.path)) continue;
    const old = fs.readFileSync(rec.path, 'utf8');
    const res = removeBlock(old);
    if (res.changed) {
      backupHostFile(root, rec.path);
      atomicWrite(rec.path, res.text);
    }
  }
  host.enabled = false;
  saveState(root, state);
  return host;
}

function enableGenericBundle(root) {
  const state = loadState(root);
  const host = state.hosts.generic;
  if (!host) throw new Error('Generic host bundle is not installed.');
  const files = applyGeneric(root, host.options || {}, state);
  host.files = files;
  host.enabled = true;
  saveState(root, state);
  return host;
}

function removeGenericBundle(root) {
  const state = loadState(root);
  const host = state.hosts.generic;
  if (!host) return { removed: [], skipped: [] };
  const files = host.files || {};
  const removed = [];
  const skipped = [];
  const removeOwned = (file, marker, hash) => {
    if (!file || !exists(file)) return;
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch (_) { return; }
    if (!text.includes(marker)) {
      skipped.push({ path: file, reason: 'missing ownership marker' });
      return;
    }
    if (hash && sha256(text) !== hash) {
      skipped.push({ path: file, reason: 'modified owned file (hash differs)' });
      return;
    }
    removePath(file);
    removed.push(file);
  };
  for (const key of ['managerSkill', 'ruleFile']) {
    const rec = files[key];
    if (!rec) continue;
    const marker = key === 'managerSkill' ? MANAGER_MARKER : RULEFILE_MARKER;
    removeOwned(rec.path, marker, rec.hash);
    removeOwned(disabledPathFor(rec.path), marker, rec.hash);
  }
  const ins = files.instructionsFile;
  if (ins && ins.path && exists(ins.path)) {
    const old = fs.readFileSync(ins.path, 'utf8');
    try {
      const res = removeBlock(old);
      if (res.changed) {
        backupHostFile(root, ins.path);
        atomicWrite(ins.path, res.text);
        removed.push(`${ins.path} (managed block)`);
      }
    } catch (err) {
      skipped.push({ path: ins.path, reason: err.message });
    }
  }
  const managerDir = host.options && host.options.skillDir ? path.join(host.options.skillDir, 'quorum-skill-manager') : null;
  try { if (managerDir && exists(managerDir) && !fs.readdirSync(managerDir).length) fs.rmdirSync(managerDir); } catch (_) { /* ignore */ }
  delete state.hosts.generic;
  saveState(root, state);
  return { removed, skipped };
}

function genericStatus(root) {
  const state = loadState(root);
  const host = state.hosts.generic || null;
  return {
    installed: Boolean(host),
    enabled: Boolean(host && host.enabled),
    verification: host ? host.verification || 'unverified' : 'not-installed',
    options: host ? host.options : null,
    files: host ? host.files : {}
  };
}

function hostStatus(root, agent) {
  const want = agent || null;
  const out = [];
  if (!want || want === 'opencode') out.push({ id: 'opencode', ...opencodeStatus(root) });
  if (!want || want === 'generic') out.push({ id: 'generic', ...genericStatus(root) });
  return out;
}

module.exports = {
  MANAGER_MARKER,
  AGENT_MARKER,
  PLUGIN_MARKER,
  RULEFILE_MARKER,
  BLOCK_BEGIN,
  BLOCK_END,
  renderRules,
  renderGenericRules,
  renderRouterAgent,
  managerSkillContent,
  pluginContent,
  validateRouterModel,
  installOpenCodeBundle,
  disableOpenCodeBundle,
  enableOpenCodeBundle,
  removeOpenCodeBundle,
  opencodeStatus,
  setRouterModel,
  installGenericBundle,
  disableGenericBundle,
  enableGenericBundle,
  removeGenericBundle,
  genericStatus,
  hostStatus,
  upsertBlock,
  removeBlock,
  backupHostFile
};
