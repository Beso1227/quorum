// quorum-skills-runtime:owned
'use strict';

// Unified health check: skills (via doctor), MCP registrations across hosts
// (config inventory + command resolution + optional live stdio probes),
// OpenCode plugins, installed runtime/host bundles, and SkillSpector
// availability. Read-only: probing a local MCP server performs the standard
// initialize/tools-list handshake and never calls its tools.

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { exists, getHome } = require('./util');
const { runDoctor } = require('./doctor');
const { runtimeStatus } = require('./runtime');
const { hostStatus } = require('./opencode');
const skillspector = require('./skillspector');

// --- config parsing --------------------------------------------------------

function stripJsonc(text) {
  const out = [];
  let i = 0;
  let inString = false;
  let escaped = false;
  while (i < text.length) {
    const c = text[i];
    if (inString) {
      out.push(c);
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') inString = false;
      i += 1;
      continue;
    }
    if (c === '"') {
      inString = true;
      out.push(c);
      i += 1;
      continue;
    }
    if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i += 1;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      i += 2;
      while (i + 1 < text.length && !(text[i] === '*' && text[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    out.push(c);
    i += 1;
  }
  return out.join('').replace(/,(\s*[}\]])/g, '$1');
}

function readJsonConfig(file) {
  try {
    return { data: JSON.parse(stripJsonc(fs.readFileSync(file, 'utf8'))), error: null };
  } catch (err) {
    return { data: null, error: err };
  }
}

// Minimal TOML reader for [mcp_servers.<name>] tables (string/bool/array/
// inline-table values). Enough for MCP registrations; not a general parser.
function parseTomlValue(raw) {
  const v = raw.trim();
  if (v.startsWith('"')) {
    try {
      return JSON.parse(v);
    } catch (_) {
      return v.slice(1, -1);
    }
  }
  if (v.startsWith('[')) {
    const inner = v.slice(1, v.lastIndexOf(']')).trim();
    if (!inner) return [];
    const items = [];
    let depth = 0;
    let cur = '';
    let inStr = false;
    for (let i = 0; i < inner.length; i += 1) {
      const c = inner[i];
      if (c === '"' && inner[i - 1] !== '\\') inStr = !inStr;
      if (!inStr && c === '[') depth += 1;
      if (!inStr && c === ']') depth -= 1;
      if (!inStr && depth === 0 && c === ',') {
        items.push(cur);
        cur = '';
      } else cur += c;
    }
    if (cur.trim()) items.push(cur);
    return items.map(parseTomlValue);
  }
  if (v.startsWith('{')) {
    const inner = v.slice(1, v.lastIndexOf('}')).trim();
    const obj = {};
    for (const part of inner.split(',')) {
      const eq = part.indexOf('=');
      if (eq > 0) obj[part.slice(0, eq).trim()] = parseTomlValue(part.slice(eq + 1));
    }
    return obj;
  }
  if (v === 'true') return true;
  if (v === 'false') return false;
  return v;
}

function readTomlMcpServers(file) {
  const servers = {};
  let current = null;
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    let line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;
    const section = line.match(/^\[\[?\s*mcp_servers(?:\.([^\]\s]+))?\s*\]\]?$/);
    if (section) {
      current = section[1] ? section[1].replace(/^"|"$/g, '') : null;
      if (current && !servers[current]) servers[current] = {};
      continue;
    }
    if (line.startsWith('[')) {
      current = null;
      continue;
    }
    if (!current) continue;
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*=\s*(.+)$/);
    if (!kv) continue;
    let value = kv[2];
    while ((value.match(/\[/g) || []).length > (value.match(/\]/g) || []).length && i + 1 < lines.length) {
      i += 1;
      value += ` ${lines[i].trim()}`;
    }
    servers[current][kv[1]] = parseTomlValue(value);
  }
  return servers;
}

// --- discovery -------------------------------------------------------------

function configCandidates(home, projectDir) {
  const files = [];
  const add = (host, file, format) => {
    if (exists(file)) files.push({ host, file, format });
  };
  const ocDir = path.join(home, '.config', 'opencode');
  add('opencode', path.join(ocDir, 'opencode.jsonc'), 'json');
  add('opencode', path.join(ocDir, 'opencode.json'), 'json');
  add('claude', path.join(home, '.claude.json'), 'json-claude');
  add('claude', path.join(home, '.claude', 'settings.json'), 'json-mcpServers');
  add('codex', path.join(home, '.codex', 'config.toml'), 'toml');
  add('cursor', path.join(home, '.cursor', 'mcp.json'), 'json-mcpServers');
  add('gemini', path.join(home, '.gemini', 'settings.json'), 'json-mcpServers');
  add('windsurf', path.join(home, '.codeium', 'windsurf', 'mcp_config.json'), 'json-mcpServers');
  const vscodeUser =
    process.platform === 'win32'
      ? path.join(home, 'AppData', 'Roaming', 'Code', 'User')
      : path.join(home, '.config', 'Code', 'User');
  add('vscode', path.join(vscodeUser, 'settings.json'), 'json-vscode');
  const globalStorage = path.join(vscodeUser, 'globalStorage');
  if (exists(globalStorage)) {
    const walk = (dir, depth) => {
      if (depth > 4) return;
      let entries = [];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch (_) {
        return;
      }
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full, depth + 1);
        else if (/mcp_settings\.json$/.test(e.name) || e.name === 'cline_mcp_settings.json') {
          files.push({ host: 'vscode-ext', file: full, format: 'json-mcpServers' });
        }
      }
    };
    walk(globalStorage, 0);
  }
  if (projectDir && path.resolve(projectDir) !== path.resolve(home)) {
    add('opencode', path.join(projectDir, 'opencode.jsonc'), 'json');
    add('opencode', path.join(projectDir, 'opencode.json'), 'json');
    add('claude', path.join(projectDir, '.mcp.json'), 'json-mcpServers');
    add('cursor', path.join(projectDir, '.cursor', 'mcp.json'), 'json-mcpServers');
    add('vscode', path.join(projectDir, '.vscode', 'mcp.json'), 'json-vscode');
  }
  return files;
}

function isServerLike(cfg) {
  return (
    cfg &&
    typeof cfg === 'object' &&
    !Array.isArray(cfg) &&
    (cfg.command !== undefined || cfg.url !== undefined || cfg.type !== undefined)
  );
}

function normalizeRecord(host, file, record, issues, out) {
  for (const [name, cfg] of Object.entries(record || {})) {
    if (!cfg || typeof cfg !== 'object') continue;
    if (!isServerLike(cfg)) {
      // Nested grouping (e.g. OpenCode "servers": { ... }): flatten one level.
      const children = Object.entries(cfg).filter(([, v]) => isServerLike(v));
      if (children.length) {
        issues.push({
          level: 'warn',
          section: 'mcps',
          code: 'mcp.nested-servers',
          message: `${host} server "${name}" is nested under mcp.${name}; flattened for check`,
          detail: file
        });
        for (const [childName, childCfg] of children) out.push(normalizeOne(host, file, childName, childCfg));
        continue;
      }
    }
    out.push(normalizeOne(host, file, name, cfg));
  }
}

function normalizeOne(host, file, name, cfg) {
  let command = cfg.command;
  let args = Array.isArray(cfg.args) ? cfg.args.map(String) : [];
  if (Array.isArray(command)) {
    args = command.slice(1).map(String);
    command = command[0];
  }
  const url = cfg.url || cfg.serverUrl || null;
  const transport = url
    ? 'remote'
    : cfg.type === 'remote' || cfg.type === 'http' || cfg.type === 'sse'
      ? 'remote'
      : 'local';
  return {
    host,
    file,
    name,
    transport,
    url: url ? String(url) : null,
    command: command ? String(command) : null,
    args,
    cwd: cfg.cwd ? String(cfg.cwd) : null,
    env:
      cfg.environment && typeof cfg.environment === 'object'
        ? cfg.environment
        : cfg.env && typeof cfg.env === 'object'
          ? cfg.env
          : {},
    enabled: !(cfg.enabled === false || cfg.disabled === true)
  };
}

function discoverMcps(home, projectDir, issues) {
  const servers = [];
  const opencodeConfigs = [];
  for (const { host, file, format } of configCandidates(home, projectDir)) {
    if (format === 'toml') {
      try {
        const record = readTomlMcpServers(file);
        for (const [name, cfg] of Object.entries(record)) servers.push(normalizeOne(host, file, name, cfg));
      } catch (err) {
        issues.push({
          level: 'error',
          section: 'mcps',
          code: 'mcp.config.invalid',
          message: `cannot parse ${file}: ${err.message}`,
          detail: file
        });
      }
      continue;
    }
    const { data, error } = readJsonConfig(file);
    if (error || !data) {
      issues.push({
        level: 'error',
        section: 'mcps',
        code: 'mcp.config.invalid',
        message: `cannot parse ${file}: ${error ? error.message : 'empty'}`,
        detail: file
      });
      continue;
    }
    if (host === 'opencode') {
      opencodeConfigs.push({ file, data });
      normalizeRecord(host, file, data.mcp || {}, issues, servers);
    } else if (format === 'json-claude') {
      normalizeRecord(host, file, data.mcpServers || {}, issues, servers);
      for (const [proj, pd] of Object.entries(data.projects || {})) {
        if (pd && typeof pd === 'object') normalizeRecord(`claude:${proj}`, file, pd.mcpServers || {}, issues, servers);
      }
    } else if (format === 'json-vscode') {
      normalizeRecord(host, file, data['mcp.servers'] || data.servers || {}, issues, servers);
    } else {
      normalizeRecord(host, file, data.mcpServers || {}, issues, servers);
    }
  }
  return { servers, opencodeConfigs };
}

// --- validation / probing ----------------------------------------------------

function resolveCommand(command, hints) {
  if (!command) return null;
  const h = hints || {};
  const sep = process.platform === 'win32' ? ';' : ':';
  const candidatesFor = (name) =>
    process.platform === 'win32' ? [`${name}.exe`, `${name}.cmd`, `${name}.bat`, name] : [name];
  if (/[\\/]/.test(command) || /^[A-Za-z]:/.test(command)) {
    const bases = [h.cwd, h.fileDir, h.home, process.cwd()].filter(Boolean);
    const tries = [path.resolve(command), ...bases.map((b) => path.join(b, command))];
    for (const t of tries) if (exists(t)) return t;
    return null;
  }
  for (const dir of String(process.env.PATH || '')
    .split(sep)
    .filter(Boolean)) {
    for (const cand of candidatesFor(command)) {
      const full = path.join(dir, cand);
      if (exists(full)) return full;
    }
  }
  return null;
}

function isPathLikeArg(arg) {
  const a = String(arg);
  return (
    /^[A-Za-z]:[\\/]/.test(a) ||
    a.startsWith('~') ||
    ((a.includes('/') || a.includes('\\')) && /\.(mjs|cjs|js|exe|py|sh|bat|cmd)$/i.test(a))
  );
}

function probeStdio(server, resolved, timeoutMs) {
  return new Promise((resolve) => {
    const isCmd = /\.cmd$|\.bat$/i.test(resolved);
    const argv = isCmd ? ['cmd.exe', '/c', resolved, ...server.args] : [resolved, ...server.args];
    let child;
    try {
      if (!path.isAbsolute(resolved) || !exists(resolved)) {
        resolve({ status: 'spawn-error', error: `refusing to probe unresolved command: ${resolved}` });
        return;
      }
      const env = { ...process.env };
      for (const [k, v] of Object.entries(server.env || {})) env[k] = String(v);
      // Residual risk (accepted, documented): .bat/.cmd servers run via cmd.exe /c, whose argument quoting differs from argv spawning; Node >=22 mitigates the known escaping CVEs. Probing still sends only initialize + tools/list.
      // codeql[js/shell-command-injection-from-environment] Probing is the feature: argv is the user's own MCP registration from their host config, resolved to an existing absolute path above and spawned without a shell; only initialize/tools-list are sent, no tool is ever called.
      child = spawn(argv[0], argv.slice(1), {
        cwd: server.cwd || undefined,
        env,
        stdio: ['pipe', 'pipe', 'ignore'],
        shell: false
      });
    } catch (err) {
      resolve({ status: 'spawn-error', error: err.message });
      return;
    }
    let done = false;
    let buf = '';
    let initialized = false;
    const finish = (status, tools, error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try {
        child.kill();
      } catch (_) {
        /* ignore */
      }
      resolve({ status, tools: tools === undefined ? null : tools, error: error || null });
    };
    const timer = setTimeout(
      () =>
        finish(
          initialized ? 'ok' : 'timeout',
          initialized ? 0 : null,
          initialized ? 'tools/list timed out' : 'initialize timed out'
        ),
      timeoutMs
    );
    const write = (obj) => {
      try {
        child.stdin.write(`${JSON.stringify(obj)}\n`);
      } catch (_) {
        /* ignore */
      }
    };
    write({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'quorum-check', version: '1' } }
    });
    child.on('error', (err) => finish('spawn-error', null, err.message));
    child.on('exit', () =>
      finish(
        initialized ? 'ok' : 'exited',
        initialized ? 0 : null,
        initialized ? undefined : 'server exited before initialize'
      )
    );
    if (child.stdout) {
      child.stdout.on('data', (chunk) => {
        buf += chunk;
        if (buf.length > 1024 * 1024) {
          finish('output-too-large', null, 'probe output exceeded 1 MiB buffer cap');
          return;
        }
        let idx;
        while ((idx = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 1);
          if (!line) continue;
          let msg;
          try {
            msg = JSON.parse(line);
          } catch (_) {
            continue;
          }
          if (msg.id === 1 && msg.result) {
            initialized = true;
            write({ jsonrpc: '2.0', method: 'notifications/initialized' });
            write({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
          } else if (msg.id === 2 && msg.result) {
            finish('ok', Array.isArray(msg.result.tools) ? msg.result.tools.length : 0);
          } else if (msg.id === 2 && msg.error) {
            finish('ok', 0, `tools/list error: ${JSON.stringify(msg.error).slice(0, 160)}`);
          }
        }
      });
    }
  });
}

function discoverPlugins(home, opencodeConfigs, issues) {
  const entries = [];
  let globalRoot = null;
  const npmNameOf = (spec) => {
    const s = String(spec);
    if (s.startsWith('@')) {
      const m = s.match(/^(@[^/]+\/[^@/]+)/);
      return m ? m[1] : s;
    }
    return s.split('@')[0];
  };
  const npmGlobalRoot = () => {
    if (globalRoot === null) {
      try {
        const { spawnSync } = require('child_process');
        // codeql[js/shell-command-injection-from-environment] Fixed 'npm root -g' query with no user input in argv.
        const r =
          process.platform === 'win32'
            ? spawnSync('cmd.exe', ['/c', 'npm', 'root', '-g'], { encoding: 'utf8', timeout: 20000 })
            : spawnSync('npm', ['root', '-g'], { encoding: 'utf8', timeout: 20000 });
        globalRoot = r.status === 0 ? String(r.stdout || '').trim() : '';
      } catch (_) {
        globalRoot = '';
      }
    }
    return globalRoot;
  };
  for (const { file, data } of opencodeConfigs) {
    const list = [
      ...(Array.isArray(data.plugin) ? data.plugin : []),
      ...(Array.isArray(data.plugins) ? data.plugins : [])
    ];
    for (const raw of list) {
      const spec = Array.isArray(raw) ? String(raw[0]) : String(raw);
      const entry = { spec, host: 'opencode', file, status: 'ok' };
      if (/^(\.\.?[\\/]|~?[\\/]|[A-Za-z]:[\\/])/.test(spec)) {
        const resolved = path.resolve(path.dirname(file), spec.replace(/^~/, home));
        if (!exists(resolved)) {
          entry.status = 'missing';
          issues.push({
            level: 'error',
            section: 'plugins',
            code: 'plugin.missing',
            message: `local plugin not found: ${spec}`,
            detail: resolved
          });
        }
      } else {
        const name = npmNameOf(spec);
        const roots = [npmGlobalRoot(), path.join(home, '.config', 'opencode', 'node_modules')].filter(Boolean);
        const found = roots.some((r) => exists(path.join(r, name, 'package.json')));
        if (!found) {
          entry.status = 'unresolved';
          issues.push({
            level: 'warn',
            section: 'plugins',
            code: 'plugin.unresolved',
            message: `plugin "${spec}" not found locally; the host may fetch it at load`,
            detail: file
          });
        }
      }
      entries.push(entry);
    }
  }
  const plugDir = path.join(home, '.config', 'opencode', 'plugins');
  if (exists(plugDir)) {
    for (const name of fs.readdirSync(plugDir).sort()) {
      entries.push({ spec: `file:${name}`, host: 'opencode', file: path.join(plugDir, name), status: 'ok' });
    }
  }
  return entries;
}

// --- aggregate ----------------------------------------------------------------

async function runCheck(root, options) {
  const o = options || {};
  const home = o.home || getHome();
  const projectDir = o.projectDir ? path.resolve(o.projectDir) : process.cwd();
  const probe = o.probe !== false;
  const timeoutMs = o.timeoutMs || 20000;
  const issues = [];
  const issue = (level, section, code, message, detail) =>
    issues.push({ level, section, code, message, detail: detail || null });

  let doctor = null;
  try {
    doctor = runDoctor(root, o.doctorOptions || o);
    for (const i of doctor.issues || []) issues.push({ ...i, section: 'skills' });
  } catch (err) {
    issue('error', 'skills', 'doctor.failed', `skills doctor failed: ${err.message}`);
  }
  const skillsSection = {
    ok: doctor ? doctor.ok : false,
    total: doctor && doctor.discovered ? doctor.discovered.total : 0,
    errors: doctor ? (doctor.issues || []).filter((i) => i.level === 'error').length : 1,
    warnings: doctor ? (doctor.issues || []).filter((i) => i.level === 'warn').length : 0
  };

  const { servers, opencodeConfigs } = discoverMcps(home, projectDir, issues);
  const seenNames = new Map();
  const serverEntries = [];
  let probed = 0;
  for (const server of servers) {
    const entry = {
      name: server.name,
      host: server.host,
      file: server.file,
      transport: server.transport,
      status: 'ok'
    };
    const dupKey = `${server.host}:${server.name.toLowerCase()}`;
    if (seenNames.has(dupKey))
      issue(
        'warn',
        'mcps',
        'mcp.duplicate',
        `duplicate MCP server "${server.name}" registered for ${server.host}`,
        server.file
      );
    seenNames.set(dupKey, true);
    if (!server.enabled) {
      entry.status = 'disabled';
      serverEntries.push(entry);
      continue;
    }
    if (server.transport === 'remote') {
      entry.status = 'remote';
      if (server.url) {
        try {
          new URL(server.url);
        } catch (_) {
          entry.status = 'invalid';
          issue('error', 'mcps', 'mcp.url.invalid', `MCP server "${server.name}" has an invalid url`, server.url);
        }
      } else {
        entry.status = 'invalid';
        issue('error', 'mcps', 'mcp.url.invalid', `remote MCP server "${server.name}" has no url`, server.file);
      }
      serverEntries.push(entry);
      continue;
    }
    const resolved = resolveCommand(server.command, { cwd: server.cwd, fileDir: path.dirname(server.file), home });
    if (!resolved) {
      entry.status = 'missing';
      issue(
        'error',
        'mcps',
        'mcp.command.missing',
        `MCP server "${server.name}" command not found: ${server.command}`,
        server.file
      );
      serverEntries.push(entry);
      continue;
    }
    entry.command = resolved;
    for (const arg of server.args) {
      if (isPathLikeArg(arg) && !resolveCommand(arg, { cwd: server.cwd, fileDir: path.dirname(server.file), home })) {
        issue(
          'warn',
          'mcps',
          'mcp.arg.missing',
          `MCP server "${server.name}" argument path not found: ${arg}`,
          server.file
        );
      }
    }
    const envRefs = new Set();
    const hay = JSON.stringify({ args: server.args, env: server.env });
    for (const m of hay.matchAll(/\$\{(?:env:)?([A-Za-z_][A-Za-z0-9_]*)\}|\$env:([A-Z_][A-Z0-9_]*)/g))
      envRefs.add(m[1] || m[2]);
    for (const name of envRefs) {
      if (!process.env[name] && !(server.env && server.env[name] !== undefined)) {
        issue(
          'warn',
          'mcps',
          'mcp.env.missing',
          `MCP server "${server.name}" references missing env var ${name}`,
          server.file
        );
      }
    }
    if (probe) {
      probed += 1;
      const result = await probeStdio(server, resolved, timeoutMs);
      entry.probed = true;
      entry.tools = result.tools;
      if (result.status !== 'ok') {
        entry.status = result.status;
        issue(
          'error',
          'mcps',
          'mcp.probe.failed',
          `MCP server "${server.name}" probe failed (${result.status}): ${result.error || ''}`.trim(),
          server.file
        );
      } else if (result.error) {
        issue('warn', 'mcps', 'mcp.probe.tools-timeout', `MCP server "${server.name}": ${result.error}`, server.file);
      }
    }
    serverEntries.push(entry);
  }
  const mcpsSection = {
    total: serverEntries.length,
    local: serverEntries.filter((s) => s.transport === 'local').length,
    remote: serverEntries.filter((s) => s.transport === 'remote').length,
    probed,
    servers: serverEntries
  };

  const pluginEntries = discoverPlugins(home, opencodeConfigs, issues);
  const pluginsSection = { total: pluginEntries.length, entries: pluginEntries };

  let rt = null;
  try {
    rt = runtimeStatus();
  } catch (_) {
    rt = null;
  }
  if (!rt || !rt.installed)
    issue(
      'warn',
      'runtime',
      'runtime.missing',
      'installed manager runtime not found; run the installer or `runtime install`'
    );
  const runtimeSection = {
    installed: Boolean(rt && rt.installed),
    version: rt && rt.version ? rt.version : null,
    missing: rt && Array.isArray(rt.missing) ? rt.missing.length : null
  };

  let hostsSection = [];
  try {
    hostsSection = (hostStatus(root) || []).map((h) => ({
      id: h.id,
      installed: Boolean(h.installed),
      enabled: Boolean(h.enabled)
    }));
  } catch (_) {
    hostsSection = [];
  }

  const scanProbe = skillspector.probeBinary();
  if (!scanProbe.available)
    issue(
      'warn',
      'skillspector',
      'scan.missing',
      'SkillSpector binary not found; installs will fail closed until it is installed'
    );
  const skillspectorSection = { available: Boolean(scanProbe.available), version: scanProbe.version || null };

  const errors = issues.filter((i) => i.level === 'error').length;
  return {
    ok: errors === 0,
    issues,
    sections: {
      skills: skillsSection,
      mcps: mcpsSection,
      plugins: pluginsSection,
      runtime: runtimeSection,
      hosts: hostsSection,
      skillspector: skillspectorSection
    },
    vault: root
  };
}

module.exports = { runCheck, probeStdio };
