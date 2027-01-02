// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const path = require('path');
const { exists, walkFiles, formatBytes, getRuntimeVersion, getRuntimeRoot } = require('./util');
const { vaultPaths, loadManifest, loadState, isDisabled } = require('./vault');
const { hostStatus } = require('./opencode');
const { readIndex } = require('./catalog');
const discover = require('./discover');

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
  managerRules: 420
};

function buildReport(root, options) {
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
  try {
    catalogChars = exists(p.catalog) ? fs.readFileSync(p.catalog, 'utf8').length : 0;
  } catch (_) {
    catalogChars = 0;
  }
  let indexEntries = 0;
  try {
    indexEntries = exists(p.index) ? readIndex(root).entries.length : 0;
  } catch (_) {
    indexEntries = 0;
  }
  const scan = discover.scanSkills(options || {});
  const discovered = scan.skills;
  const byScope = { global: 0, project: 0, custom: 0, other: 0 };
  for (const s of discovered) {
    if (byScope[s.scope] !== undefined) byScope[s.scope] += 1;
    else byScope.other += 1;
  }
  const hosts = hostStatus(root);
  const opencodeHost = hosts.find((h) => h.id === 'opencode');
  const genericHost = hosts.find((h) => h.id === 'generic');
  let nativeKeep = [...new Set(manifest.keep || [])].sort();
  const managerActive = Boolean(
    (opencodeHost && opencodeHost.installed && opencodeHost.enabled) ||
    (genericHost && genericHost.installed && genericHost.enabled)
  );
  const genericActive = Boolean(genericHost && genericHost.installed && genericHost.enabled);
  let fixedChars = 0;
  if (managerActive) fixedChars += FIXED_OVERHEAD_CHARS.quorumDescription + FIXED_OVERHEAD_CHARS.managerDescription;
  if (genericActive) fixedChars += FIXED_OVERHEAD_CHARS.managerRules;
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
    discovered: {
      total: discovered.length,
      enabled: discovered.filter((s) => !s.disabled).length,
      disabled: discovered.filter((s) => s.disabled).length,
      global: byScope.global,
      project: byScope.project,
      custom: byScope.custom,
      other: byScope.other,
      duplicates: scan.duplicates.length,
      unhealthy: discovered.filter((s) => !s.health.ok).length,
      roots: discover.summarizeRoots(scan)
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
      opencode: false,
      generic: genericActive,
      nativeFirst: true,
      managerSkill: managerActive,
      fixedChars,
      fixedTokensRough: Math.ceil(fixedChars / 4),
      note: 'Native-first installs only the manager skill; skills stay in host discovery and no always-on rules or routing are injected.'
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
  lines.push(
    `  vaulted skills: ${report.vault.entries} (${report.vault.enabled} enabled, ${report.vault.disabled} disabled)`
  );
  lines.push(
    `  vault files: ${report.vault.files}, bodies: ${report.vault.filesFormatted} (~${report.vault.bodyTokensRough} tokens rough)`
  );
  lines.push(
    `  catalog: ${report.catalog.entries} entries, ${report.catalog.chars} chars (~${report.catalog.tokensRough} tokens rough)`
  );
  lines.push(`  metadata text: ${report.metadata.chars} chars (~${report.metadata.tokensRough} tokens rough)`);
  lines.push(
    `  native kept skills: ${report.nativeKeep.length}${report.nativeKeep.length ? ` (${report.nativeKeep.join(', ')})` : ''}`
  );
  lines.push(`  quarantined copies: ${report.quarantined}`);
  lines.push('');
  lines.push('Discovered skills (native host discovery):');
  lines.push(
    `  total: ${report.discovered.total} (${report.discovered.enabled} enabled, ${report.discovered.disabled} disabled)`
  );
  lines.push(
    `  scopes: global ${report.discovered.global}, project ${report.discovered.project}, custom ${report.discovered.custom}${report.discovered.other ? `, other ${report.discovered.other}` : ''}`
  );
  lines.push(`  duplicates: ${report.discovered.duplicates}, unhealthy: ${report.discovered.unhealthy}`);
  lines.push('');
  lines.push('Always-on overhead (rough):');
  lines.push(`  OpenCode injection active: ${report.alwaysOn.opencode ? 'yes' : 'no'}`);
  lines.push(`  Generic manager rules active: ${report.alwaysOn.generic ? 'yes' : 'no'}`);
  lines.push(
    `  fixed description/rule text: ${report.alwaysOn.fixedChars} chars (~${report.alwaysOn.fixedTokensRough} tokens rough)`
  );
  lines.push(`  ${report.alwaysOn.note}`);
  lines.push('');
  lines.push('Hosts:');
  for (const h of report.hosts) {
    lines.push(
      `  ${h.id}: ${h.installed ? (h.enabled ? 'enabled' : 'disabled') : 'not installed'} (verification: ${h.verification || 'unverified'})`
    );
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

module.exports = { buildReport, formatReport };
