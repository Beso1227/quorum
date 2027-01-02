#!/usr/bin/env node
// Deterministic scorer for the Quorum detection pilot (see README.md).
// Rule (predeclared): a finding matches a defect iff same file and the
// finding text contains any of the defect's root-cause keywords.
// One TP per defect; extra matches are duplicates; unmatched findings are FP.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const ground = JSON.parse(readFileSync(path.join(here, 'ground-truth.json'), 'utf8'));

function norm(p) { return String(p).replace(/\\/g, '/'); }

function scoreFindings(findings) {
  const used = new Set();
  const perDefect = [];
  let duplicates = 0;
  for (const defect of ground.defects) {
    const matches = findings.filter((f) => {
      if (used.has(f)) return false;
      if (norm(f.file) !== norm(defect.file)) return false;
      const text = String(f.issue || '').toLowerCase();
      return defect.keywords.some((k) => text.includes(k.toLowerCase()));
    });
    const hit = matches.length > 0;
    if (hit) { used.add(matches[0]); duplicates += Math.max(0, matches.length - 1); }
    perDefect.push({ id: defect.id, category: defect.category, hit });
  }
  const tp = perDefect.filter((d) => d.hit).length;
  const fn = ground.defects.length - tp;
  const fpList = findings.filter((f) => !used.has(f));
  const fp = fpList.length;
  const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
  const recall = tp / ground.defects.length;
  const f1 = precision + recall === 0 ? 0 : (2 * tp) / (2 * tp + fp + fn);
  const byCategory = {};
  for (const d of perDefect) {
    byCategory[d.category] ??= { hit: 0, total: 0 };
    byCategory[d.category].total++;
    if (d.hit) byCategory[d.category].hit++;
  }
  // False positives located in clean-control modules are clean alarms.
  const cleanAlarms = fpList.filter((f) => norm(f.file).endsWith('clean.js'));
  return {
    findings: findings.length, tp, fp, fn, duplicates,
    precision: +precision.toFixed(4), recall: +recall.toFixed(4), f1: +f1.toFixed(4),
    missed: perDefect.filter((d) => !d.hit).map((d) => d.id),
    byCategory,
    falsePositives: fpList.map((f) => ({ file: f.file, line: f.line ?? null, issue: f.issue })),
  };
}

const files = process.argv.slice(2);
if (files.length < 1) {
  console.error('usage: node benchmarks/score.mjs <findings.json> [...]');
  process.exit(2);
}
const out = {};
for (const f of files) {
  const data = JSON.parse(readFileSync(f, 'utf8'));
  const findings = Array.isArray(data) ? data : data.findings;
  if (!Array.isArray(findings)) { console.error(`no findings array in ${f}`); process.exit(2); }
  out[path.basename(f)] = scoreFindings(findings);
}
console.log(JSON.stringify(out, null, 2));
