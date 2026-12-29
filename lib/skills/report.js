// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const path = require('path');
const { exists, walkFiles, formatBytes, getRuntimeVersion, getRuntimeRoot } = require('./util');
const { vaultPaths, loadManifest, loadState, isDisabled } = require('./vault');
const { hostStatus } = require('./opencode');
const { readIndex } = require('./catalog');

function countFilesBytes(dir) {
  let files = 0;
  let bytes = 0;
  for (const e of walkFiles(dir)) {
    if (e.type !== 'file') continue;
    files += 1;
    bytes += e.size || 0;
  }
  return { files, bytes };
}

const FIXED_OVERHEAD_CHARS = {
  quorumDescription: 900,
  managerDescription: 250,
  routerDescription: 220,
  pluginRules: 889
};

function buildReport(root) {
  const p = vaultPaths(root);
  const manifest = exists(p.manifest) ? loadManifest(root) : { entries: {}, keep: [], disabled: [], quarantine: [] };
  const state = exists(p.state) ? loadState(root) : { hosts: {} };
  const ids = Object.keys(manifest.entries || {}).sort();
  const vaultRows = [];
  let vaultBodiesBytes = 0;
  let vaultFiles = 0;
  let descriptionsChars = 0;
  let enabledCount = 0;
  let disabledCount = 0;
  for (const id of ids) {
    const dir = path.join(p.skills, id);
    const counts = exists(dir) ? countFilesBytes(dir) : { files: 0, bytes: 0 };
    const entry = manifest.entries[id];
    const enabled = !isDisabled(manifest, id);
    if (enabled) enabledCount += 1;
    else disabledCount += 1;
    vaultBodiesBytes += counts.bytes;
    vaultFiles += counts.files;
    descriptionsChars += (entry.description || '').length + 200;
    vaultRows.push({
      id,
      enabled,
      descriptionChars: (entry.description || '').length,
      files: counts.files,
      bytes: counts.bytes,
      source: entry.source ? entry.source.type : 'unknown'
    });
  }
  let catalogChars = 0;
  try { catalogChars = exists(p.catalog) ? fs.readFileSync(p.catalog, 'utf8').length : 0; } catch (_) { catalogChars = 0; }
  let indexEntries = 0;
  try { indexEntries = readIndex(root).entries.length; } catch (_) { indexEntries = 0; }
  const hosts = hostStatus(root);
  const opencodeHost = hosts.find((h) => h.id === 'opencode');
  const genericHost = hosts.find((h) => h.id === 'generic');
  let nativeKeep = [...new Set(manifest.keep || [])].sort();
  try {
    for (const id of manifest.keep || []) {
      if (!nativeKeep.includes(id)) nativeKeep.push(id);
    }
  } catch (_) { nativeKeep = []; }
  const fixedChars = Object.values(FIXED_OVERHEAD_CHARS).reduce((a, b) => a + b, 0);
  return {
    label: 'Rough estimates only — not billing advice and no guaranteed savings.',
    vault: {
      root: p.root,
      entries: ids.length,
      enabled: enabledCount,
      disabled: disabledCount,
      files: vaultFiles,
      bodyBytes: vaultBodiesBytes,
      bodyTokensRough: Math.ceil(vaultBodiesBytes / 4),
      filesFormatted: formatBytes(vaultBodiesBytes)
    },
    catalog: {
      entries: indexEntries,
      chars: catalogChars,
      tokensRough: Math.ceil(catalogChars / 4)
    },
    metadata: {
      chars: descriptionsChars,
      tokensRough: Math.ceil(descriptionsChars / 4)
    },
    alwaysOn: {
      opencode: Boolean(opencodeHost && opencodeHost.installed && opencodeHost.enabled),
      generic: Boolean(genericHost && genericHost.installed && genericHost.enabled),
      fixedChars,
      fixedTokensRough: Math.ceil(fixedChars / 4),
      note: 'OpenCode router work happens in a child context; only the shortlist returns to the main agent.'
    },
    nativeKeep,
    quarantined: (manifest.quarantine || []).length,
    hosts,
    runtimeVersion: getRuntimeVersion(),
    runtimeRoot: getRuntimeRoot(),
    rows: vaultRows
  };
}

function formatReport(report) {
  const lines = [];
  lines.push('Quorum Skills — prompt x-ray');
  lines.push(report.label);
  lines.push('');
  lines.push(`Vault: ${report.vault.root}`);
  lines.push(`  vaulted skills: ${report.vault.entries} (${report.vault.enabled} enabled, ${report.vault.disabled} disabled)`);
  lines.push(`  vault files: ${report.vault.files}, bodies: ${report.vault.filesFormatted} (~${report.vault.bodyTokensRough} tokens rough)`);
  lines.push(`  catalog: ${report.catalog.entries} entries, ${report.catalog.chars} chars (~${report.catalog.tokensRough} tokens rough)`);
  lines.push(`  metadata text: ${report.metadata.chars} chars (~${report.metadata.tokensRough} tokens rough)`);
  lines.push(`  native kept skills: ${report.nativeKeep.length}${report.nativeKeep.length ? ` (${report.nativeKeep.join(', ')})` : ''}`);
  lines.push(`  quarantined copies: ${report.quarantined}`);
  lines.push('');
  lines.push('Always-on overhead (rough):');
  lines.push(`  OpenCode injection active: ${report.alwaysOn.opencode ? 'yes' : 'no'}`);
  lines.push(`  Generic rules active: ${report.alwaysOn.generic ? 'yes' : 'no'}`);
  lines.push(`  fixed rule/description text: ${report.alwaysOn.fixedChars} chars (~${report.alwaysOn.fixedTokensRough} tokens rough)`);
  lines.push(`  ${report.alwaysOn.note}`);
  lines.push('');
  lines.push('Hosts:');
  for (const h of report.hosts) {
    lines.push(`  ${h.id}: ${h.installed ? (h.enabled ? 'enabled' : 'disabled') : 'not installed'} (verification: ${h.verification || 'unverified'})`);
  }
  lines.push(`Runtime: v${report.runtimeVersion} at ${report.runtimeRoot}`);
  if (report.rows.length) {
    lines.push('');
    lines.push('Vaulted skills:');
    for (const r of report.rows) {
      lines.push(`  ${r.enabled ? 'on ' : 'off'} ${r.id} — ${r.source}, ${r.files} file(s), ${formatBytes(r.bytes)}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

module.exports = { buildReport, formatReport, FIXED_OVERHEAD_CHARS };
