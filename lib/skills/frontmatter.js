// quorum-skills-runtime:owned
'use strict';

function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function decodeDoubleQuoted(value) {
  return value.replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[nrtbfv0\\"/])/g, (m, esc) => {
    const ch = esc[0];
    if (ch === 'u' || ch === 'x') return String.fromCharCode(parseInt(esc.slice(1), 16));
    switch (ch) {
      case 'n':
        return '\n';
      case 'r':
        return '\r';
      case 't':
        return '\t';
      case 'b':
        return '\b';
      case 'f':
        return '\f';
      case 'v':
        return '\v';
      case '0':
        return '\0';
      default:
        return ch;
    }
  });
}

function cleanScalar(value) {
  let v = String(value == null ? '' : value).trim();
  if (v.startsWith('"') && v.endsWith('"') && v.length >= 2) {
    v = decodeDoubleQuoted(v.slice(1, -1));
  } else if (v.startsWith("'") && v.endsWith("'") && v.length >= 2) {
    v = v.slice(1, -1).replace(/''/g, "'");
  }
  return v.replace(/\s+/g, ' ').trim();
}

function collectIndented(lines, start) {
  const collected = [];
  let i = start;
  let indent = null;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      collected.push('');
      i += 1;
      continue;
    }
    const m = line.match(/^([ \t]*)/);
    const lead = m ? m[1].length : 0;
    if (lead === 0) break;
    if (indent === null) indent = lead;
    collected.push(line.slice(Math.min(indent, lead)));
    i += 1;
  }
  while (collected.length && collected[collected.length - 1] === '') collected.pop();
  return { lines: collected, next: i };
}

function foldLines(lines) {
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line) {
      out.push('\n');
      continue;
    }
    if (out.length && !out[out.length - 1].endsWith('\n')) out.push(' ');
    out.push(line.trim());
  }
  return out.join('').trim();
}

// Minimal dependency-free frontmatter reader for the fields skills use.
// It never evaluates YAML tags, anchors, or arbitrary objects.
function parseFrontmatter(text) {
  const source = stripBom(String(text == null ? '' : text)).replace(/\r\n?/g, '\n');
  const lines = source.split('\n');
  const data = {};
  if (lines[0] !== '---') return { data, body: source, hasFrontmatter: false };
  let end = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i] === '---' || lines[i] === '...') {
      end = i;
      break;
    }
  }
  if (end === -1) return { data, body: source, hasFrontmatter: false };
  const fm = lines.slice(1, end);
  let i = 0;
  while (i < fm.length) {
    const line = fm[i];
    if (!line.trim() || line.trim().startsWith('#')) {
      i += 1;
      continue;
    }
    if (/^[ \t]/.test(line)) {
      i += 1;
      continue;
    }
    const m = line.match(/^([A-Za-z0-9_.\/-]+):(?:\s*(.*))?$/);
    if (!m) {
      i += 1;
      continue;
    }
    const key = m[1];
    const raw = (m[2] || '').trim();
    i += 1;
    if (!raw) {
      // Nested object (metadata) is intentionally kept out of the flat map.
      const nested = collectIndented(fm, i);
      const hasChild = nested.lines.some((l) => /^[A-Za-z0-9_.\/-]+:/.test(l));
      if (hasChild) {
        data[key] = '';
        i = nested.next;
      } else {
        data[key] = foldLines(nested.lines);
        i = nested.next;
      }
      continue;
    }
    if (/^[>|][+-]?$/.test(raw)) {
      const block = collectIndented(fm, i);
      data[key] = raw.startsWith('>') ? foldLines(block.lines) : block.lines.join('\n').trim();
      i = block.next;
      continue;
    }
    // Plain or quoted scalar, possibly continued on indented lines.
    const block = collectIndented(fm, i);
    if (block.lines.length) {
      data[key] = cleanScalar([raw, ...block.lines].join(' '));
    } else {
      data[key] = cleanScalar(raw);
    }
    i = block.next;
  }
  return { data, body: lines.slice(end + 1).join('\n'), hasFrontmatter: true };
}

function extractHeadings(body, limit) {
  const out = [];
  const max = limit || 8;
  const re = /^(#{1,3})\s+(.+?)\s*#*\s*$/gm;
  let m;
  while ((m = re.exec(body || '')) && out.length < max) {
    const text = m[2].replace(/[`*_]/g, '').replace(/\s+/g, ' ').trim();
    if (text) out.push(text);
  }
  return out;
}

module.exports = { parseFrontmatter, extractHeadings };
