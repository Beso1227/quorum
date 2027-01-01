// quorum-skills-runtime:owned
'use strict';

// Remote skill discovery against the skills.sh search API — the same backend
// Vercel's `skills find` uses: GET <base>/api/search?q=<query>&owner=<owner>
// returns { skills: [{ id, name, installs, source }] } where id is the slug
// (owner/repo/skill-path) and source is the GitHub owner/repo. The base URL
// is overridable via SKILLS_API_URL (upstream parity) or
// QUORUM_SKILLS_API_URL (mirrors/offline registries).

const DEFAULT_BASE = 'https://skills.sh';

function registryBase() {
  const base = process.env.SKILLS_API_URL || process.env.QUORUM_SKILLS_API_URL || DEFAULT_BASE;
  return String(base).replace(/\/+$/, '');
}

function sanitizeText(value, max) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001f\u007f\u200b-\u206f\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max || 200);
}

function formatInstalls(count) {
  const n = Number(count) || 0;
  if (!n) return '';
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M installs`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K installs`;
  return `${n} install${n === 1 ? '' : 's'}`;
}

function skillNameOf(skill) {
  const slug = String((skill && skill.slug) || '');
  const parts = slug.split('/').filter(Boolean);
  return parts.length ? parts[parts.length - 1] : String((skill && skill.name) || '');
}

function installCommand(skill) {
  const name = skillNameOf(skill);
  if (skill && skill.source && name) return `quorum skills add ${skill.source}@${name}`;
  if (skill && skill.slug) return `quorum skills add ${skill.slug}`;
  return 'quorum skills add <owner/repo@skill>';
}

async function searchSkills(query, opts) {
  const o = opts || {};
  const base = o.baseUrl || registryBase();
  const params = new URLSearchParams({ q: String(query || '') });
  if (o.owner) params.set('owner', String(o.owner));
  const url = `${base}/api/search?${params.toString()}`;
  const fetchImpl = o.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== 'function') throw new Error('fetch is unavailable in this Node runtime; upgrade Node to >=18 for `find`');
  let res;
  try {
    res = await fetchImpl(url, { signal: AbortSignal.timeout(o.timeoutMs || 15000) });
  } catch (err) {
    throw new Error(`skills search failed (${url}): ${err.message}`);
  }
  if (!res.ok) throw new Error(`skills search failed: HTTP ${res.status} (${url})`);
  const data = await res.json().catch(() => null);
  const list = data && Array.isArray(data.skills) ? data.skills : [];
  return list.map((s) => ({
    name: sanitizeText(s && s.name),
    slug: sanitizeText(s && s.id),
    source: sanitizeText(s && s.source),
    installs: Number(s && s.installs) || 0
  })).filter((s) => s.slug || s.name);
}

module.exports = {
  DEFAULT_BASE,
  registryBase,
  sanitizeText,
  formatInstalls,
  skillNameOf,
  installCommand,
  searchSkills
};
