// quorum-skills-runtime:owned
'use strict';

// Mandatory SkillSpector gate (NVIDIA/SkillSpector) before any install/update.
//
// Gate mapping follows the README "Recommended gate mapping" example
// (https://github.com/NVIDIA/SkillSpector/blob/main/README.md):
// require a fresh, complete, static-only scan; allow only a SAFE
// recommendation with no finding above MEDIUM. We map the documented
// recommendation tiers onto install outcomes:
//   SAFE (and no HIGH/CRITICAL issue) -> allow
//   CAUTION, or SAFE with a HIGH issue -> warn (explicit confirmation required)
//   DO_NOT_INSTALL, incomplete/failed scan, or wrong scan scope -> block
// Static scans run with --no-llm: no network model calls and no credentials.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { ensureDir, exists, atomicWrite } = require('./util');

const GUIDANCE =
  'SkillSpector is required before installing skills. Install it with pipx: `pipx install "skillspector[mcp]"` (or `pip install "skillspector[mcp]"`, or Docker — see https://github.com/NVIDIA/SkillSpector), then re-run.';

class ScanBlockedError extends Error {
  constructor(message, scan) {
    super(message);
    this.name = 'ScanBlockedError';
    this.code = 'skillspector.blocked';
    this.scan = scan || null;
  }
}

function parseCommand(command) {
  const tokens = String(command || '').match(/"([^"]+)"|'([^']+)'|(\S+)/g) || [];
  return tokens
    .map((t) => {
      if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return t.slice(1, -1);
      return t;
    })
    .filter(Boolean);
}

function binaryCommand() {
  const configured = process.env.SKILLSPECTOR_BIN;
  if (configured) {
    const parts = parseCommand(configured);
    if (parts.length) return parts;
  }
  return ['skillspector'];
}

function probeBinary() {
  const cmd = binaryCommand();
  const res = spawnSync(cmd[0], [...cmd.slice(1), '--version'], { encoding: 'utf8', timeout: 15000 });
  if (res.error || res.status !== 0) return { available: false, command: cmd.join(' ') };
  return { available: true, command: cmd.join(' '), version: String(res.stdout || '').trim() };
}

function normalizeIssue(issue) {
  if (!issue || typeof issue !== 'object') return { severity: 'UNKNOWN', message: String(issue || '') };
  return {
    severity: String(issue.severity || 'UNKNOWN').toUpperCase(),
    file: issue.file || issue.path || null,
    line: issue.line || null,
    category: issue.category || issue.rule || null,
    message: issue.message || issue.description || ''
  };
}

function evaluateGate(report, exitCode) {
  const issues = [];
  const fail = (reason) => ({
    tier: 'block',
    reasons: [reason],
    recommendation: null,
    score: null,
    severity: null,
    findings: []
  });
  if (exitCode !== 0 && exitCode !== 1) issues.push(`SkillSpector failed (exit ${exitCode})`);
  if (!report || typeof report !== 'object') issues.push('SkillSpector did not return a valid JSON report');
  if (issues.length) return fail(issues[0]);
  if (report.execution_successful !== true)
    return fail('SkillSpector could not complete the scan (execution_successful is not true)');
  const metadata = report.metadata || {};
  if (metadata.llm_requested !== false)
    return fail('SkillSpector did not report the requested static-only scope (metadata.llm_requested is not false)');
  const completeness = report.analysis_completeness || {};
  if (completeness.is_complete !== true)
    return fail('SkillSpector analysis is incomplete; refusing to install on a partial scan');
  const risk = report.risk_assessment || {};
  const score =
    typeof risk.score === 'number' ? risk.score : typeof report.risk_score === 'number' ? report.risk_score : null;
  const recommendation = String(risk.recommendation || report.recommendation || '').toUpperCase() || null;
  const severity = String(risk.severity || '').toUpperCase() || null;
  const findings = Array.isArray(report.issues) ? report.issues.map(normalizeIssue) : [];
  const hasCritical = findings.some((f) => f.severity === 'CRITICAL');
  const hasHigh = findings.some((f) => f.severity === 'HIGH');

  if (recommendation === 'DO_NOT_INSTALL' || (score !== null && score > 50) || hasCritical) {
    return {
      tier: 'block',
      reasons: [
        `SkillSpector verdict: ${recommendation || 'DO_NOT_INSTALL'}${score !== null ? ` (score ${score})` : ''}`
      ],
      recommendation,
      score,
      severity,
      findings
    };
  }
  if (recommendation === 'CAUTION' || hasHigh || (score !== null && score > 20)) {
    return {
      tier: 'warn',
      reasons: [
        `SkillSpector verdict: ${recommendation || 'CAUTION'}${score !== null ? ` (score ${score})` : ''} — explicit confirmation required`
      ],
      recommendation,
      score,
      severity,
      findings
    };
  }
  return {
    tier: 'allow',
    reasons: [`SkillSpector verdict: ${recommendation || 'SAFE'}`],
    recommendation: recommendation || 'SAFE',
    score,
    severity,
    findings
  };
}

function formatFindings(scan, limit) {
  const lines = [];
  if (scan && scan.missing) lines.push(GUIDANCE);
  if (scan && scan.reasons) for (const r of scan.reasons) lines.push(r);
  const findings = (scan && scan.findings) || [];
  for (const f of findings.slice(0, limit || 10)) {
    lines.push(
      `  [${f.severity}] ${f.file || '?'}${f.line ? `:${f.line}` : ''} ${f.category || ''} — ${f.message}`.trim()
    );
  }
  if (scan && scan.reportPath) lines.push(`report: ${scan.reportPath}`);
  return lines.join('\n');
}

// Run the scanner against a staged skill directory (read-only).
// opts: { applying, confirmed, skipScan, baseline, root, id, timeoutMs }
function scanStagedSkill(dir, opts) {
  const o = opts || {};
  if (o.skipScan) {
    if (!o.confirmed) {
      throw new Error(
        '--skip-scan requires --yes (explicit confirmation that you are bypassing the SkillSpector gate)'
      );
    }
    return {
      tier: 'skipped',
      skipped: true,
      reasons: ['SkillSpector scan skipped (--skip-scan with --yes)'],
      findings: [],
      recommendation: null,
      score: null
    };
  }
  const probe = probeBinary();
  if (!probe.available) {
    return {
      tier: 'block',
      missing: true,
      reasons: ['SkillSpector binary not found; failing closed — nothing was installed'],
      guidance: GUIDANCE,
      findings: [],
      recommendation: null,
      score: null
    };
  }
  let reportPath;
  if (o.applying && o.root) {
    const stamp = new Date()
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d+Z$/, 'Z');
    const safeId = String(o.id || 'skill').replace(/[^\w.-]+/g, '-');
    reportPath = path.join(o.root, 'backups', 'scans', `${stamp}-${safeId}.json`);
  } else {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'quorum-skillspector-'));
    reportPath = path.join(tmp, `${String(o.id || 'skill').replace(/[^\w.-]+/g, '-')}.json`);
  }
  const cmd = binaryCommand();
  // Capture the JSON report from stdout (the documented integration):
  // `--output` file reports are unsupported by the scanner on Windows.
  const args = [...cmd.slice(1), 'scan', '--no-llm', '--format', 'json', '--fail-on-incomplete'];
  if (o.baseline && exists(o.baseline)) args.push('--baseline', o.baseline);
  args.push('--', dir);
  ensureDir(path.dirname(reportPath));
  const res = spawnSync(cmd[0], args, {
    encoding: 'utf8',
    timeout: o.timeoutMs || 180000,
    maxBuffer: 16 * 1024 * 1024
  });
  let report = null;
  if (res.stdout) {
    try {
      report = JSON.parse(res.stdout);
    } catch (_) {
      report = null;
    }
  }
  if (report) {
    try {
      atomicWrite(reportPath, JSON.stringify(report, null, 2));
    } catch (_) {
      /* parse result still gates */
    }
  } else if (res.stdout) {
    try {
      atomicWrite(reportPath, res.stdout);
    } catch (_) {
      /* ignore */
    }
  }
  const exitCode = typeof res.status === 'number' ? res.status : 2;
  const gate = evaluateGate(report, exitCode);
  return { ...gate, reportPath, exitCode, stderr: res.error ? res.error.message : (res.stderr || '').trim() };
}

function findBaseline(root, opts) {
  const o = opts || {};
  if (o.baseline) return exists(o.baseline) ? o.baseline : null;
  if (root) {
    const candidate = path.join(root, '.skillspector-baseline.yaml');
    if (exists(candidate)) return candidate;
  }
  if (o.scopeDir) {
    const candidate = path.join(o.scopeDir, '.skillspector-baseline.yaml');
    if (exists(candidate)) return candidate;
  }
  return null;
}

// Enforce a scan result for an applying install. Throws ScanBlockedError.
function enforceGate(scan, opts) {
  const o = opts || {};
  if (!scan || scan.tier === 'allow' || scan.tier === 'skipped') return scan;
  if (scan.tier === 'warn' && o.confirmed) return scan;
  const what =
    scan.tier === 'warn'
      ? 'SkillSpector warning-tier findings require explicit confirmation (--yes) after review'
      : 'SkillSpector gate blocked this install';
  throw new ScanBlockedError(`${what}:\n${formatFindings(scan)}`, scan);
}

function scanRecord(scan) {
  if (!scan) return null;
  return {
    verdict: scan.recommendation || (scan.tier === 'skipped' ? 'SKIPPED' : scan.tier.toUpperCase()),
    tier: scan.tier,
    score: scan.score !== undefined ? scan.score : null,
    at: new Date().toISOString(),
    report: scan.reportPath || null,
    failed: scan.tier === 'block'
  };
}

module.exports = {
  GUIDANCE,
  probeBinary,
  evaluateGate,
  scanStagedSkill,
  findBaseline,
  enforceGate,
  scanRecord
};
