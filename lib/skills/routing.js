// quorum-skills-runtime:owned
'use strict';

// Host-adapter registry + generated skill routing blocks.
//
// Every adapter path below was verified against the host's official docs
// (source URL recorded per adapter). Hosts without a verified instructions
// file are absent from HOST_ADAPTERS and reported as `routing: unsupported`
// by doctor instead of guessing a path.

const fs = require('fs');
const path = require('path');
const { atomicWrite, ensureDir, exists, copyTree, getHome } = require('./util');
const { isInside, pathKey } = require('./discover');

const ROUTING_BEGIN = '<!-- quorum:skills-routing:start -->';
const ROUTING_END = '<!-- quorum:skills-routing:end -->';
const GATE_SKILL = 'verification-before-completion';
// Manager-owned skills are reserved for vault/duplicate purposes, but they
// must still appear in generated routing — otherwise the finder itself
// never auto-loads on skill-management tasks.
const ROUTING_INCLUDED_RESERVED = new Set(['quorum-skill-manager', 'quorum-update']);

function routable(skill) {
  return (
    Boolean(skill) &&
    !skill.disabled &&
    (!skill.reserved || ROUTING_INCLUDED_RESERVED.has(String(skill.id).toLowerCase()))
  );
}

const HOST_ADAPTERS = {
  // https://opencode.ai/docs/rules/ — global ~/.config/opencode/AGENTS.md, else ~/.claude/CLAUDE.md fallback
  opencode: {
    hosts: ['opencode'],
    compatHosts: ['opencode', 'agents-compat', 'claude-code-compat'],
    source: 'https://opencode.ai/docs/rules/',
    global: (home) => path.join(home, '.config', 'opencode', 'AGENTS.md'),
    project: (dir) => path.join(dir, 'AGENTS.md')
  },
  // https://code.claude.com/docs/en/memory — user ~/.claude/CLAUDE.md, project ./CLAUDE.md
  'claude-code-compat': {
    hosts: ['claude-code-compat'],
    compatHosts: ['claude-code-compat'],
    source: 'https://code.claude.com/docs/en/memory',
    global: (home) => path.join(home, '.claude', 'CLAUDE.md'),
    project: (dir) => path.join(dir, 'CLAUDE.md')
  },
  // https://developers.openai.com/codex/guides/agents-md/ — global ~/.codex/AGENTS.md
  // (AGENTS.override.md takes precedence when present; we write the canonical AGENTS.md)
  codex: {
    hosts: ['codex'],
    compatHosts: ['codex'],
    source: 'https://developers.openai.com/codex/guides/agents-md/',
    global: (home) => path.join(home, '.codex', 'AGENTS.md'),
    project: (dir) => path.join(dir, 'AGENTS.md')
  },
  // https://google-gemini.github.io/gemini-cli/docs/cli/gemini-md.html — global ~/.gemini/GEMINI.md, project GEMINI.md
  'gemini-cli': {
    hosts: ['gemini-cli'],
    compatHosts: ['gemini-cli'],
    source: 'https://google-gemini.github.io/gemini-cli/docs/cli/gemini-md.html',
    global: (home) => path.join(home, '.gemini', 'GEMINI.md'),
    project: (dir) => path.join(dir, 'GEMINI.md')
  },
  // https://cursor.com/docs/rules — project .cursor/rules/*.mdc; user rule files in ~/.cursor/rules stay local.
  // Project routing also lands in AGENTS.md (Cursor reads it automatically) so one mechanism covers both.
  cursor: {
    hosts: ['cursor'],
    compatHosts: ['cursor'],
    source: 'https://cursor.com/docs/rules',
    global: (home) => path.join(home, '.cursor', 'rules', 'quorum-skills-routing.mdc'),
    project: (dir) => path.join(dir, 'AGENTS.md')
  },
  // https://docs.cline.bot/features/cline-rules — global ~/.cline/rules, project .cline/rules/
  cline: {
    hosts: ['cline'],
    compatHosts: ['cline'],
    source: 'https://docs.cline.bot/features/cline-rules',
    global: (home) => path.join(home, '.cline', 'rules', 'quorum-skills-routing.md'),
    project: (dir) => path.join(dir, '.cline', 'rules', 'quorum-skills-routing.md')
  },
  // https://roocodeinc.github.io/Roo-Code/features/custom-instructions/ — global ~/.roo/rules/, project .roo/rules/
  'roo-code': {
    hosts: ['roo-code'],
    compatHosts: ['roo-code'],
    source: 'https://roocodeinc.github.io/Roo-Code/features/custom-instructions/',
    global: (home) => path.join(home, '.roo', 'rules', 'quorum-skills-routing.md'),
    project: (dir) => path.join(dir, '.roo', 'rules', 'quorum-skills-routing.md')
  },
  // https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions
  // Project instructions file .github/copilot-instructions.md verified; no verified global file path -> global unsupported.
  'github-copilot': {
    hosts: ['github-copilot'],
    compatHosts: ['github-copilot'],
    source:
      'https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions',
    global: null,
    project: (dir) => path.join(dir, '.github', 'copilot-instructions.md')
  }
};

function adapterFor(host) {
  return HOST_ADAPTERS[host] || null;
}

function adapterCoveringHost(host) {
  for (const [key, adapter] of Object.entries(HOST_ADAPTERS)) {
    if (adapter.compatHosts.includes(host)) return { key, adapter };
  }
  return null;
}

function sortSkills(skills) {
  return [...(skills || [])].sort(
    (a, b) =>
      String(a.id).toLowerCase().localeCompare(String(b.id).toLowerCase()) ||
      String(a.path || '').localeCompare(String(b.path || ''))
  );
}

function triggerPhrase(description) {
  const flat = String(description || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/`/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  const m = flat.match(/(?:use|used|invoke)\s+(?:when|automatically)\b[^.]*/i);
  let phrase = m ? m[0].trim() : flat.split(/[.!?]\s/)[0].trim();
  if (phrase.length > 120) phrase = `${phrase.slice(0, 117)}...`;
  return phrase;
}

function scopeRank(skill) {
  return { project: 0, global: 1, custom: 2 }[skill.scope] || 3;
}

// Deterministic block generation. skills: discovered skill objects.
// opts.shadowedGlobalIds: ids that also exist at global scope (project file
// declares that the project copy shadows the global one).
function generateRoutingBlock(skills, opts) {
  const o = opts || {};
  const usable = sortSkills((skills || []).filter(routable));
  const byId = new Map();
  for (const s of usable) {
    const key = String(s.id).toLowerCase();
    if (!byId.has(key)) byId.set(key, []);
    byId.get(key).push(s);
  }
  const canonical = [];
  const duplicates = [];
  for (const [key, copies] of byId) {
    const sorted = [...copies].sort(
      (a, b) =>
        scopeRank(a) - scopeRank(b) ||
        String(a.host || '').localeCompare(String(b.host || '')) ||
        String(a.path || '').localeCompare(String(b.path || ''))
    );
    canonical.push(sorted[0]);
    if (sorted.length > 1) duplicates.push({ id: sorted[0].id, copies: sorted });
  }
  canonical.sort((a, b) => String(a.id).toLowerCase().localeCompare(String(b.id).toLowerCase()));
  const auto = canonical.filter((s) => !s.disableModelInvocation);
  const manual = canonical.filter((s) => s.disableModelInvocation);

  const lines = [
    ROUTING_BEGIN,
    '## Quorum skill routing (auto-generated — edits between the markers are overwritten by sync)',
    '',
    '- Before any task work, your first tool call must load the matching skill with the skill tool; load the primary skill plus any applicable secondary skill. A skill the user names explicitly always wins.',
    '- Re-scan this table whenever the task pivots (implementation hits a failure → debugging skill; work finishes → verification skill).',
    `- Completion gate: before any "done / fixed / passing" claim, load \`${GATE_SKILL}\` if it is installed.`,
    '',
    '### Auto-load skills',
    ''
  ];
  if (auto.length) {
    for (const s of auto) {
      lines.push(`- \`${s.id}\` — ${triggerPhrase(s.description)}`);
      for (const cli of s.cliEntries || s.cli || []) {
        const command = cli.command || cli.shim || cli.target || cli.file;
        if (command) lines.push(`  - CLI: ${cli.name} — ${command} (call this CLI when the skill applies)`);
      }
    }
  } else {
    lines.push('- (none discovered for this scope)');
  }
  const shadowed = (o.shadowedGlobalIds || []).filter((id) => byId.has(String(id).toLowerCase()));
  if (duplicates.length || shadowed.length) {
    lines.push('', '### Canonical picks', '');
    for (const d of duplicates.sort((a, b) => a.id.localeCompare(b.id))) {
      const first = d.copies[0];
      lines.push(
        `- \`${d.id}\`: canonical copy is the ${first.scope} one (${first.host || 'unknown host'}); load that ID`
      );
    }
    for (const id of [...shadowed].sort())
      lines.push(`- \`${id}\`: this project copy shadows the global copy of the same ID`);
  }
  lines.push('', '### User-invoked only — never auto-select', '');
  if (manual.length) {
    for (const s of manual) lines.push(`- \`${s.id}\` — user-invoked only; never auto-select`);
  } else {
    lines.push('- (none)');
  }
  lines.push('', ROUTING_END);
  return lines.join('\n');
}

function extractRoutingBlock(text) {
  const source = String(text == null ? '' : text);
  const begin = source.indexOf(ROUTING_BEGIN);
  const end = source.indexOf(ROUTING_END);
  if (begin === -1 && end === -1) return { present: false, damaged: false, block: null };
  if (begin === -1 || end === -1 || end < begin) return { present: false, damaged: true, block: null };
  return { present: true, damaged: false, block: source.slice(begin, end + ROUTING_END.length) };
}

function mergeRoutingBlock(text, block) {
  const source = String(text == null ? '' : text);
  const begin = source.indexOf(ROUTING_BEGIN);
  const end = source.indexOf(ROUTING_END);
  if ((begin === -1) !== (end === -1) || (begin !== -1 && end < begin)) {
    throw new Error('Instructions file has a damaged Quorum routing marker block');
  }
  if (begin !== -1) return source.slice(0, begin) + block + source.slice(end + ROUTING_END.length);
  return `${source}${source ? '\n' : ''}${block}\n`;
}

function removeRoutingBlock(text) {
  const source = String(text == null ? '' : text);
  const begin = source.indexOf(ROUTING_BEGIN);
  const end = source.indexOf(ROUTING_END);
  if (begin === -1 && end === -1) return { changed: false, text: source };
  if (begin === -1 || end === -1 || end < begin)
    throw new Error('Instructions file has a damaged Quorum routing marker block');
  let before = source.slice(0, begin);
  let after = source.slice(end + ROUTING_END.length);
  if (after.startsWith('\n')) after = after.slice(1);
  if (before.endsWith('\n')) before = before.slice(0, -1);
  return { changed: true, text: before + after };
}

function routingTokens(blockText) {
  const heading = blockText.indexOf('User-invoked only');
  const main = heading === -1 ? blockText : blockText.slice(0, heading);
  const user = heading === -1 ? '' : blockText.slice(heading);
  const grab = (s) => [...s.matchAll(/`([^`\n]+)`/g)].map((m) => m[1].trim()).filter(Boolean);
  return { main: grab(main), user: grab(user) };
}

function tokenCovers(token, id) {
  if (token.endsWith('*')) return String(id).toLowerCase().startsWith(token.slice(0, -1).toLowerCase());
  return token.toLowerCase() === String(id).toLowerCase();
}

function checkRoutingCoverage(skills, blockText) {
  const issues = [];
  if (!blockText) return issues;
  const usable = (skills || []).filter(routable);
  const auto = usable.filter((s) => !s.disableModelInvocation);
  const manual = usable.filter((s) => s.disableModelInvocation);
  const { main, user } = routingTokens(blockText);
  for (const s of auto) {
    if (!main.some((t) => tokenCovers(t, s.id))) {
      issues.push({
        level: 'error',
        code: 'routing.coverage',
        message: `skill '${s.id}' is not covered by the routing block`,
        detail: s.path || null
      });
    }
  }
  for (const s of manual) {
    if (!user.some((t) => tokenCovers(t, s.id))) {
      issues.push({
        level: 'error',
        code: 'routing.coverage',
        message: `user-invoked-only skill '${s.id}' is missing from the routing user-invoked list`,
        detail: s.path || null
      });
    }
    if (main.some((t) => tokenCovers(t, s.id))) {
      issues.push({
        level: 'error',
        code: 'routing.coverage',
        message: `user-invoked-only skill '${s.id}' must not appear in the auto-load list`,
        detail: s.path || null
      });
    }
  }
  const autoIds = new Set(auto.map((s) => String(s.id).toLowerCase()));
  const manualIds = new Set(manual.map((s) => String(s.id).toLowerCase()));
  for (const token of new Set(main)) {
    if (token.toLowerCase() === GATE_SKILL.toLowerCase()) continue;
    if (token.toLowerCase() === 'done / fixed / passing') continue;
    if (token.endsWith('*')) {
      const any = auto.some((s) => tokenCovers(token, s.id));
      if (!any)
        issues.push({
          level: 'error',
          code: 'routing.stale',
          message: `routing wildcard '${token}' matches no discovered skill`
        });
      continue;
    }
    const lower = token.toLowerCase();
    if (manualIds.has(lower)) continue; // already reported as coverage above
    if (!autoIds.has(lower)) {
      issues.push({
        level: 'error',
        code: 'routing.stale',
        message: `routing block references unknown or disabled skill '${token}'`
      });
    }
  }
  for (const token of new Set(user)) {
    if (token.toLowerCase() === GATE_SKILL.toLowerCase()) continue;
    if (token.endsWith('*')) {
      if (!manual.some((s) => tokenCovers(token, s.id))) {
        issues.push({
          level: 'error',
          code: 'routing.stale',
          message: `routing wildcard '${token}' matches no user-invoked-only skill`
        });
      }
      continue;
    }
    if (!manualIds.has(token.toLowerCase())) {
      issues.push({
        level: 'error',
        code: 'routing.stale',
        message: `routing user-invoked list references unknown or disabled skill '${token}'`
      });
    }
  }
  return issues;
}

function backupInstructionsFile(vaultRoot, file) {
  if (!exists(file)) return null;
  const dir = path.join(vaultRoot, 'backups', 'host-files');
  ensureDir(dir);
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z');
  const dest = path.join(dir, `${stamp}-${path.basename(file)}`);
  try {
    copyTree(file, dest);
  } catch (_) {
    /* ignore backup failure */
  }
  return dest;
}

function previewRoutingFile(file, skills, opts) {
  const old = exists(file) ? fs.readFileSync(file, 'utf8') : '';
  const block = generateRoutingBlock(skills, opts || {});
  const merged = mergeRoutingBlock(old, block);
  return { file, changed: merged !== old, block, before: old, after: merged };
}

function applyRoutingFile(vaultRoot, file, skills, opts) {
  const o = opts || {};
  const preview = previewRoutingFile(file, skills, o);
  let backup = null;
  if (preview.changed && !o.dryRun) {
    backup = backupInstructionsFile(vaultRoot, file);
    ensureDir(path.dirname(file));
    atomicWrite(file, preview.after);
  }
  return { ...preview, backup };
}

// Set-based line diff for previews (deterministic; good enough for a block).
function diffLines(before, after) {
  const b = new Set(String(before || '').split('\n'));
  const a = new Set(String(after || '').split('\n'));
  const out = [];
  for (const line of String(after || '').split('\n')) if (!b.has(line)) out.push(`+ ${line}`);
  for (const line of String(before || '').split('\n')) if (!a.has(line)) out.push(`- ${line}`);
  return out;
}

// Routing targets actually in play for a scan: one per (adapter, scope) where
// the host skills root exists or skills were discovered there.
function routingTargets(scan, opts) {
  const o = opts || {};
  const home = o.home || getHome();
  const projectDir = o.projectDir ? path.resolve(o.projectDir) : process.cwd();
  const skills = (scan && scan.skills) || [];
  const roots = (scan && scan.roots) || [];
  const targets = [];
  for (const [key, adapter] of Object.entries(HOST_ADAPTERS)) {
    const inScope = (scope) =>
      skills.filter(
        (s) =>
          s.scope === scope &&
          adapter.compatHosts.includes(s.host) &&
          (!s.reserved || ROUTING_INCLUDED_RESERVED.has(String(s.id).toLowerCase()))
      );
    const rootExists = (scope) =>
      roots.some((r) => r.scope === scope && adapter.compatHosts.includes(r.host) && r.exists);
    if (adapter.global && (rootExists('global') || inScope('global').length)) {
      targets.push({
        host: key,
        scope: 'global',
        file: adapter.global(home),
        source: adapter.source,
        skills: inScope('global')
      });
    }
    if (rootExists('project') || inScope('project').length) {
      const pRoot = roots.find((r) => r.scope === 'project' && adapter.compatHosts.includes(r.host));
      const dir = (pRoot && pRoot.projectDir) || projectDir;
      const globalIds = new Set(inScope('global').map((s) => String(s.id).toLowerCase()));
      const shadowedGlobalIds = inScope('project')
        .filter((s) => globalIds.has(String(s.id).toLowerCase()))
        .map((s) => s.id);
      targets.push({
        host: key,
        scope: 'project',
        file: adapter.project(dir),
        source: adapter.source,
        skills: inScope('project'),
        shadowedGlobalIds
      });
    }
  }
  // Dedupe by file (e.g. opencode and codex project both -> <dir>/AGENTS.md):
  // covered skills are merged into the first target for that file.
  const byFile = new Map();
  for (const t of targets) {
    const key = pathKey(t.file);
    if (!byFile.has(key)) {
      byFile.set(key, t);
      continue;
    }
    const existing = byFile.get(key);
    existing.skills = sortSkills([...existing.skills, ...t.skills]);
    existing.shadowedGlobalIds = [...new Set([...(existing.shadowedGlobalIds || []), ...(t.shadowedGlobalIds || [])])];
  }
  return [...byFile.values()]
    .filter(
      (t) => !(t.scope === 'global' && isInside(path.resolve(projectDir), t.file) && !exists(path.dirname(t.file)))
    )
    .sort((a, b) => a.scope.localeCompare(b.scope) || a.host.localeCompare(b.host) || a.file.localeCompare(b.file));
}

module.exports = {
  HOST_ADAPTERS,
  adapterFor,
  adapterCoveringHost,
  generateRoutingBlock,
  extractRoutingBlock,
  mergeRoutingBlock,
  removeRoutingBlock,
  checkRoutingCoverage,
  previewRoutingFile,
  applyRoutingFile,
  diffLines,
  routingTargets
};
