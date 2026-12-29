// quorum-skills-runtime:owned
'use strict';

const { readIndex } = require('./catalog');
const { normalizeText } = require('./util');

function tokenize(text) {
  return normalizeText(text)
    .toLowerCase()
    .split(/[^\p{L}\p{N}_-]+/u)
    .filter((t) => t.length > 1);
}

function snippet(text, max) {
  const clean = normalizeText(text);
  const limit = max || 160;
  if (clean.length <= limit) return clean;
  return `${clean.slice(0, limit - 1).trimEnd()}…`;
}

function searchIndex(index, query, limit) {
  const q = normalizeText(query).toLowerCase();
  if (!q) return [];
  const max = Math.max(1, Math.min(Number(limit) || 5, 20));
  const tokens = tokenize(q);
  const scored = [];
  for (const entry of index.entries || []) {
    if (entry.enabled === false) continue;
    const id = String(entry.id || '').toLowerCase();
    const name = String(entry.name || '').toLowerCase();
    const desc = String(entry.description || '').toLowerCase();
    const heads = (entry.headings || []).join(' ').toLowerCase();
    let score = 0;
    if (q === id) score += 1000;
    if (q === name) score += 900;
    if (q && id.includes(q)) score += 120;
    if (q && name.includes(q)) score += 110;
    if (q && desc.includes(q)) score += 40;
    for (const t of tokens) {
      if (id === t) score += 100;
      else if (id.includes(t)) score += 35;
      if (name.includes(t)) score += 30;
      const descCount = (desc.match(new RegExp(escapeRegExp(t), 'g')) || []).length;
      if (descCount) score += Math.min(descCount, 4) * 8;
      if (heads.includes(t)) score += 12;
    }
    if (score > 0) {
      scored.push({ ...entry, score });
    }
  }
  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return scored.slice(0, max);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function searchVault(root, query, limit) {
  const index = readIndex(root);
  return searchIndex(index, query, limit);
}

function formatCandidate(entry, rank, vaultRoot) {
  const desc = snippet(entry.description || '(no description)', 160);
  let pathHint = entry.skillFile || entry.pathHint || null;
  if (!pathHint) {
    pathHint = vaultRoot
      ? `${vaultRoot.replace(/\\/g, '/')}/skills/${entry.id}/SKILL.md`
      : `skills/${entry.id}/SKILL.md`;
  } else {
    pathHint = String(pathHint).replace(/\\/g, '/');
  }
  const tag = entry.scope && entry.scope !== 'vault' ? ` [${entry.scope}${entry.host ? `/${entry.host}` : ''}]` : '';
  if (rank == null) return `${entry.id}${tag} - ${entry.name || entry.id} - ${desc} - ${pathHint}`;
  return `${rank}. ${entry.id}${tag} - ${entry.name || entry.id} - ${desc} - ${pathHint}`;
}

module.exports = { searchIndex, searchVault, formatCandidate, tokenize, snippet };
