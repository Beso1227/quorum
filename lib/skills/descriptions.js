// quorum-skills-runtime:owned
'use strict';

// Description trigger-language validation + mechanical repair.
// The package is zero-runtime-dependency (enforced by tests), so frontmatter
// parsing reuses the existing dependency-free parser in frontmatter.js, which
// already handles plain, quoted, and block scalars.

const fs = require('fs');
const path = require('path');
const { parseFrontmatter } = require('./frontmatter');
const { atomicWrite, ensureDir, exists, copyTree } = require('./util');

const PREFIX = 'Use when applicable: ';
const TRIGGER_RE = /\b(?:use|used|invoke)\s+(?:when|automatically)\b/i;

function hasTriggerLanguage(description) {
  return TRIGGER_RE.test(String(description == null ? '' : description).replace(/\s+/g, ' '));
}

function splitLines(text) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  return { lines: text.split(/\r\n|\n/), eol };
}

// Pure text fix: insert PREFIX only, preserving the original scalar style.
function fixDescriptionText(text) {
  const source = String(text == null ? '' : text);
  const parsed = parseFrontmatter(source);
  if (!parsed.hasFrontmatter) return { changed: false, text: source, style: null, reason: 'no frontmatter' };
  const description = parsed.data.description || '';
  if (!description) return { changed: false, text: source, style: null, reason: 'description is missing' };
  if (description.length + PREFIX.length > 1024) return { changed: false, text: source, style: null, reason: 'prefix would exceed the 1024-char host limit' };
  if (hasTriggerLanguage(description)) return { changed: false, text: source, style: null, reason: 'already has trigger language' };

  const { lines, eol } = splitLines(source);
  let end = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '---' || lines[i].trim() === '...') { end = i; break; }
  }
  if (end === -1) return { changed: false, text: source, style: null, reason: 'unterminated frontmatter' };

  for (let i = 1; i < end; i += 1) {
    const m = lines[i].match(/^description:(\s*)(.*)$/);
    if (!m) continue;
    const rest = m[2];
    if (/^[>|][+-]?\d*\s*(?:#.*)?$/.test(rest.trim())) {
      for (let j = i + 1; j < end; j += 1) {
        if (!lines[j].trim()) continue;
        lines[j] = lines[j].replace(/^([ \t]*)/, `$1${PREFIX}`);
        return { changed: true, text: lines.join(eol), style: 'block' };
      }
      return { changed: false, text: source, style: 'block', reason: 'empty block scalar' };
    }
    if (rest.startsWith('"') || rest.startsWith("'")) {
      lines[i] = `${lines[i].slice(0, lines[i].indexOf(rest))}${rest[0]}${PREFIX}${rest.slice(1)}`;
      return { changed: true, text: lines.join(eol), style: rest[0] === '"' ? 'double-quoted' : 'single-quoted' };
    }
    if (rest.trim()) {
      lines[i] = `description:${m[1] || ' '}${PREFIX}${rest}`;
      return { changed: true, text: lines.join(eol), style: 'plain' };
    }
    // `description:` followed by indented plain continuation lines.
    for (let j = i + 1; j < end; j += 1) {
      if (!lines[j].trim()) continue;
      lines[j] = lines[j].replace(/^([ \t]*)/, `$1${PREFIX}`);
      return { changed: true, text: lines.join(eol), style: 'plain-multiline' };
    }
    return { changed: false, text: source, style: null, reason: 'description is empty' };
  }
  return { changed: false, text: source, style: null, reason: 'no description key' };
}

function stamp() {
  return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
}

// Plan fixes for discovered skills without writing anything.
function planDescriptionFixes(skills) {
  const plan = [];
  for (const skill of skills || []) {
    if (!skill || skill.disabled || !skill.skillFile || !exists(skill.skillFile)) continue;
    let text = '';
    try { text = fs.readFileSync(skill.skillFile, 'utf8'); } catch (_) { continue; }
    const fixed = fixDescriptionText(text);
    plan.push({ skill, id: skill.id, file: skill.skillFile, changed: fixed.changed, style: fixed.style, reason: fixed.reason || null, text: fixed.text });
  }
  return plan;
}

// Apply a plan from planDescriptionFixes; every changed file is copied to
// backupDir first (when given). Returns the entries that were applied.
function applyDescriptionFixes(plan, backupDir) {
  const applied = [];
  for (const entry of plan || []) {
    if (!entry.changed) continue;
    if (backupDir) {
      ensureDir(backupDir);
      const base = `${stamp()}-${String(entry.id).replace(/[^\w.-]+/g, '-')}-${path.basename(entry.file)}`;
      try { copyTree(entry.file, path.join(backupDir, base)); } catch (_) { /* ignore backup failure */ }
    }
    atomicWrite(entry.file, entry.text);
    applied.push(entry);
  }
  return applied;
}

function fixDescriptionFile(file, backupDir) {
  if (!exists(file)) return { changed: false, reason: 'missing file' };
  const plan = planDescriptionFixes([{ id: path.basename(path.dirname(file)), skillFile: file, disabled: false }]);
  const applied = applyDescriptionFixes(plan, backupDir || null);
  const entry = plan[0] || { changed: false, style: null, reason: 'unreadable' };
  return { changed: applied.length > 0, style: entry.style, reason: entry.reason };
}

module.exports = {
  PREFIX,
  hasTriggerLanguage,
  fixDescriptionText,
  fixDescriptionFile,
  planDescriptionFixes,
  applyDescriptionFixes
};
