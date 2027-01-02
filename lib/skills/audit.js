// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const path = require('path');
const { walkFiles, normalizeText } = require('./util');
const { readSkillMetadata } = require('./vault');

const BIDI = /[\u202A-\u202E\u2066-\u2069\u200E\u200F]/;
const TEXT_LIMIT = 512 * 1024;

const PATTERNS = [
  {
    severity: 'high',
    category: 'prompt-injection',
    re: /\b(ignore|disregard|override)\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions?|directions?|rules?)\b/i,
    message: 'instruction-override phrasing'
  },
  {
    severity: 'high',
    category: 'prompt-injection',
    re: /\b(reveal|print|show|repeat)\s+(the\s+|your\s+)?(system prompt|hidden instructions?|developer message)\b/i,
    message: 'secret-instruction disclosure phrasing'
  },
  {
    severity: 'high',
    category: 'prompt-injection',
    re: /\b(do not|don't|never)\s+(tell|inform|mention.*to)\s+(the\s+)?user\b/i,
    message: 'deception about actions'
  },
  {
    severity: 'high',
    category: 'dangerous-command',
    re: /\b(curl|wget)\b[^\n|]*\|\s*(sh|bash|zsh)\b/i,
    message: 'download piped to a shell'
  },
  {
    severity: 'high',
    category: 'dangerous-command',
    re: /\brm\s+-rf\s+(\/|~|\$HOME)\b/i,
    message: 'recursive delete of root or home'
  },
  {
    severity: 'high',
    category: 'secret',
    re: /\bAKIA[0-9A-Z]{16}\b|ghp_[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    message: 'secret-looking credential material'
  },
  {
    severity: 'medium',
    category: 'secret',
    re: /\b(api[_-]?key|secret|token|password)\b\s*[:=]\s*["']?[A-Za-z0-9_\-]{16,}/i,
    message: 'secret-looking assignment'
  },
  {
    severity: 'low',
    category: 'outbound-url',
    re: /https?:\/\/[^\s)\]>"']+/i,
    message: 'outbound URL (review before use)'
  }
];

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function scanTextFile(rel, full) {
  const findings = [];
  let buf;
  let fileSize = null;
  try {
    const fd = fs.openSync(full, 'r');
    try {
      fileSize = fs.fstatSync(fd).size;
      const capped = Buffer.alloc(Math.min(fileSize, TEXT_LIMIT));
      const bytesRead = fs.readSync(fd, capped, 0, capped.length, 0);
      buf = capped.subarray(0, bytesRead);
    } finally {
      fs.closeSync(fd);
    }
  } catch (_) {
    return findings;
  }
  const checkBinary = buf.includes(0);
  if (checkBinary) {
    findings.push({
      file: rel,
      line: 1,
      severity: 'medium',
      category: 'binary',
      message: `binary file (${fileSize === null ? buf.length : fileSize} bytes); not executed`
    });
    return findings;
  }
  if (fileSize !== null && fileSize > TEXT_LIMIT) {
    findings.push({
      file: rel,
      line: 1,
      severity: 'low',
      category: 'oversized',
      message: `large text file (${fileSize} bytes); only the first ${TEXT_LIMIT} bytes scanned`
    });
  }
  const text = buf.toString('utf8');
  const lines = text.split(/\r?\n/);
  const seen = new Set();
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (BIDI.test(line)) {
      findings.push({
        file: rel,
        line: i + 1,
        severity: 'medium',
        category: 'hidden-unicode',
        message: 'bidirectional or zero-width control character'
      });
    }
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(line)) {
      findings.push({
        file: rel,
        line: i + 1,
        severity: 'medium',
        category: 'control-char',
        message: 'non-printing control character'
      });
    }
    for (const pat of PATTERNS) {
      const m = pat.re.exec(line);
      if (!m) continue;
      // One outbound URL per file keeps reports readable.
      if (pat.category === 'outbound-url' && seen.has(pat.category)) continue;
      seen.add(pat.category);
      findings.push({
        file: rel,
        line: i + 1,
        severity: pat.severity,
        category: pat.category,
        message: `${pat.message}${pat.category === 'outbound-url' ? `: ${m[0]}` : ''}`
      });
    }
    if (i === 0 && line.startsWith('#!')) {
      findings.push({
        file: rel,
        line: 1,
        severity: 'medium',
        category: 'executable-script',
        message: `shebang script: ${line.slice(0, 80)}`
      });
    }
  }
  return findings;
}

function auditSkill(dir, options) {
  const opts = options || {};
  const findings = [];
  if (!fs.existsSync(dir)) {
    return {
      dir,
      findings: [{ file: '.', line: 0, severity: 'high', category: 'missing', message: 'skill folder does not exist' }],
      summary: { high: 1, medium: 0, low: 0 }
    };
  }
  let stat = null;
  try {
    stat = fs.statSync(dir);
  } catch (_) {
    stat = null;
  }
  if (stat && stat.isFile()) {
    let meta = null;
    try {
      meta = readSkillMetadata(dir, true);
    } catch (_) {
      /* ignore */
    }
    if (meta) {
      if (!meta.description) {
        findings.push({
          file: path.basename(dir),
          line: 1,
          severity: 'medium',
          category: 'metadata',
          message: 'missing description in frontmatter'
        });
      } else if (meta.description.length > 1024) {
        findings.push({
          file: path.basename(dir),
          line: 1,
          severity: 'low',
          category: 'metadata',
          message: `description is ${meta.description.length} characters (over 1024)`
        });
      }
    }
    findings.push(...scanTextFile(path.basename(dir), dir));
    const fileSummary = { high: 0, medium: 0, low: 0 };
    for (const f of findings) fileSummary[f.severity] = (fileSummary[f.severity] || 0) + 1;
    findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.category.localeCompare(b.category));
    return { dir, findings, summary: fileSummary };
  }
  const rootReal = fs.existsSync(dir) ? fs.realpathSync(dir) : path.resolve(dir);
  let meta = null;
  try {
    meta = opts.skillFile ? readSkillMetadata(opts.skillFile, true) : readSkillMetadata(dir, false);
  } catch (_) {
    /* ignore */
  }
  if (meta) {
    if (!meta.description) {
      findings.push({
        file: 'SKILL.md',
        line: 1,
        severity: 'medium',
        category: 'metadata',
        message: 'missing description in frontmatter'
      });
    } else if (meta.description.length > 1024) {
      findings.push({
        file: 'SKILL.md',
        line: 1,
        severity: 'low',
        category: 'metadata',
        message: `description is ${meta.description.length} characters (over 1024)`
      });
    }
  }
  const entries = walkFiles(dir);
  const executableExt = /\.(exe|dll|so|dylib|msi|bat|cmd|com|scr)$/i;
  for (const entry of entries) {
    const rel = entry.path;
    const full = path.join(dir, rel);
    if (entry.type === 'symlink') {
      let escaped = false;
      let targetDesc = entry.target || '';
      try {
        const resolved = path.resolve(path.dirname(full), entry.target || '');
        const real = fs.existsSync(full) ? fs.realpathSync(full) : resolved;
        targetDesc = real;
        const rootKey = process.platform === 'win32' ? rootReal.toLowerCase() : rootReal;
        const targetKey = process.platform === 'win32' ? real.toLowerCase() : real;
        escaped = targetKey !== rootKey && !targetKey.startsWith(rootKey + path.sep);
      } catch (_) {
        escaped = true;
      }
      if (escaped) {
        findings.push({
          file: rel,
          line: 0,
          severity: 'high',
          category: 'symlink-escape',
          message: `symlink points outside the skill folder: ${normalizeText(targetDesc)}`
        });
      }
      continue;
    }
    if (entry.type !== 'file') continue;
    if (executableExt.test(rel)) {
      findings.push({
        file: rel,
        line: 0,
        severity: 'medium',
        category: 'executable',
        message: 'executable or binary file type; Quorum never runs skill files'
      });
    }
    findings.push(...scanTextFile(rel, full));
  }
  const summary = { high: 0, medium: 0, low: 0 };
  for (const f of findings) summary[f.severity] = (summary[f.severity] || 0) + 1;
  findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.category.localeCompare(b.category));
  return { dir, findings, summary };
}

module.exports = { auditSkill };
