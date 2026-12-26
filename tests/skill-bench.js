#!/usr/bin/env node
'use strict';

// Optional manual benchmark for the Quorum Skills OpenCode bundle.
// Not part of `npm test`: it launches a real OpenCode CLI against two isolated
// HOME profiles (one with native skills, one with Quorum's vault + router).
//
// Usage:
//   node tests/skill-bench.js \
//     --native-home /path/to/native-profile \
//     --quorum-home /path/to/quorum-profile \
//     --opencode /path/to/opencode \
//     --model opencode/hy4-flash-free \
//     --repeats 3 --out results.json

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CONDITIONS = [
  {
    id: 'baseline',
    prompt: 'Reply with OK only.',
    check: (text) => /^OK\b/i.test(text.trim())
  },
  {
    id: 'route',
    prompt: 'Which installed skill is the best match for creating an isometric technical drawing of a coffee machine? Reply with the skill ID only.',
    check: (text) => text.trim().toLowerCase() === 'anatomy'
  },
  {
    id: 'load',
    prompt: 'Load the installed tdd skill and reply with its first Markdown heading only.',
    check: (text) => /^#\s+Test-Driven Development\b/im.test(text.trim())
  },
  {
    id: 'no-match',
    prompt: 'Which installed skill is the best match for filing personal income taxes? Reply with NO_MATCH if none fits.',
    check: (text) => /^NO_MATCH\b/i.test(text.trim())
  }
];

function usage() {
  console.log(`Usage: node tests/skill-bench.js --native-home DIR --quorum-home DIR --model PROVIDER/MODEL [options]

Runs the same four OpenCode prompts against an isolated native-skills profile
and an isolated Quorum-skills profile, then prints medians and writes JSON.

Required:
  --native-home DIR   Isolated HOME/USERPROFILE with native skills
  --quorum-home DIR   Isolated HOME/USERPROFILE with Quorum skills set up
  --model MODEL       Model passed to opencode run --model

Options:
  --opencode CMD      OpenCode CLI executable (default: opencode)
  --repeats N         Runs per prompt/profile (default: 3)
  --conditions LIST   Comma-separated subset: baseline,route,load,no-match
  --out FILE          Write full JSON results (default: skill-bench-results.json)
  --timeout-ms N      Per-run timeout in milliseconds (default: 300000)
  --help              Show this help

The profiles are not modified by this script (OpenCode may create its own
cache/state files inside them). Do not commit profile data or secrets.`);
}

function parseArgs(argv) {
  const opts = {
    opencode: 'opencode',
    repeats: 3,
    conditions: CONDITIONS.map((c) => c.id),
    out: 'skill-bench-results.json',
    timeoutMs: 300000
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
      continue;
    }
    const take = () => {
      if (i + 1 >= argv.length) throw new Error(`Missing value for ${arg}`);
      return argv[++i];
    };
    if (arg === '--native-home') opts.nativeHome = take();
    else if (arg === '--quorum-home') opts.quorumHome = take();
    else if (arg === '--model') opts.model = take();
    else if (arg === '--opencode') opts.opencode = take();
    else if (arg === '--repeats') opts.repeats = Number(take());
    else if (arg === '--conditions') opts.conditions = take().split(',').map((s) => s.trim()).filter(Boolean);
    else if (arg === '--out') opts.out = take();
    else if (arg === '--timeout-ms') opts.timeoutMs = Number(take());
    else throw new Error(`Unknown option: ${arg}`);
  }
  return opts;
}

function sumTokens(tokens) {
  const input = tokens.input || 0;
  const output = tokens.output || 0;
  const reasoning = tokens.reasoning || 0;
  const cacheRead = (tokens.cache && tokens.cache.read) || 0;
  const cacheWrite = (tokens.cache && tokens.cache.write) || 0;
  return {
    input,
    output,
    reasoning,
    cacheRead,
    cacheWrite,
    prompt: input + cacheRead,
    generated: output + reasoning,
    total: input + cacheRead + output + reasoning
  };
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function profileEnv(profileHome) {
  const env = {
    ...process.env,
    USERPROFILE: profileHome,
    HOME: profileHome,
    XDG_CONFIG_HOME: path.join(profileHome, '.config'),
    XDG_DATA_HOME: path.join(profileHome, '.local', 'share'),
    XDG_STATE_HOME: path.join(profileHome, '.local', 'state')
  };
  delete env.QUORUM_HOME;
  return env;
}

function runOpenCode(opencode, args, env, cwd, timeoutMs) {
  const r = spawnSync(opencode, args, {
    env,
    cwd,
    encoding: 'utf8',
    maxBuffer: 200 * 1024 * 1024,
    timeout: timeoutMs
  });
  return {
    status: r.status,
    stdout: r.stdout || '',
    stderr: r.stderr || '',
    error: r.error ? String(r.error) : null
  };
}

function exportSession(opencode, profileHome, id, cwd, timeoutMs) {
  const r = runOpenCode(opencode, ['session', 'export', '--standalone', id], profileEnv(profileHome), cwd, timeoutMs);
  if (r.status !== 0) return { id, error: (r.stderr || r.stdout || 'export failed').slice(0, 400) };
  try {
    const j = JSON.parse(r.stdout.replace(/^\uFEFF/, ''));
    const stepTokens = [];
    const tools = [];
    const texts = [];
    for (const m of j.messages || []) {
      if (m.type === 'assistant' && m.tokens) stepTokens.push(sumTokens(m.tokens));
      if (!Array.isArray(m.content)) continue;
      for (const part of m.content) {
        if (part.type === 'text' && part.text) texts.push(part.text);
        if (part.type === 'tool') {
          const st = part.state || {};
          tools.push({
            name: part.tool || part.name,
            status: st.status,
            input: st.input,
            error: st.error ? (st.error.message || String(st.error)) : undefined
          });
        }
      }
    }
    const cumulative = stepTokens.reduce((acc, t) => {
      for (const k of Object.keys(acc)) acc[k] += t[k];
      return acc;
    }, { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0, prompt: 0, generated: 0, total: 0 });
    const peakPrompt = stepTokens.reduce((m, t) => Math.max(m, t.prompt), 0);
    const info = j.info || {};
    return {
      id,
      parentID: info.parentID,
      title: info.title,
      agent: info.agent,
      outcome: info.outcome,
      reportedTokens: sumTokens(info.tokens || {}),
      steps: stepTokens,
      cumulative,
      peakPrompt,
      tools,
      texts
    };
  } catch (e) {
    return { id, error: `parse: ${String(e).slice(0, 300)}` };
  }
}

function runOnce(cond, profile, opts, dir) {
  const title = `skill-bench-${cond.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const env = profileEnv(dir);
  const cwd = process.cwd();
  const started = Date.now();
  const run = runOpenCode(opts.opencode, [
    'run', '--standalone', '--format', 'json', '--model', opts.model, '--title', title, cond.prompt
  ], env, cwd, opts.timeoutMs);
  const elapsedMs = Date.now() - started;

  const childIds = new Set();
  let sessionID = null;
  let finalText = '';
  let parseErrors = 0;
  for (const line of run.stdout.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let ev;
    try { ev = JSON.parse(line); } catch (_) { parseErrors++; continue; }
    if (ev.sessionID) sessionID = sessionID || ev.sessionID;
    if (ev.type === 'text' && ev.part && typeof ev.part.text === 'string') finalText = ev.part.text;
    if (ev.type === 'tool_use' && ev.part && ev.part.tool === 'subagent') {
      for (const m of JSON.stringify(ev).matchAll(/ses_[A-Za-z0-9]+/g)) {
        if (m[0] !== sessionID) childIds.add(m[0]);
      }
    }
    if (ev.type === 'background_wait' && Array.isArray(ev.jobs)) {
      for (const job of ev.jobs) {
        if (job.kind === 'subagent' && job.id && job.id !== sessionID) childIds.add(job.id);
      }
    }
  }

  const result = {
    condition: cond.id,
    profile,
    ok: run.status === 0 && !!sessionID,
    runStatus: run.status,
    parseErrors,
    elapsedMs,
    finalText,
    correct: false,
    stderrTail: run.stderr.slice(-300),
    mainSteps: null,
    mainPeakPrompt: null,
    main: null,
    mainTools: [],
    children: [],
    total: null
  };
  if (!sessionID) return result;

  const main = exportSession(opts.opencode, dir, sessionID, cwd, opts.timeoutMs);
  const children = [...childIds].map((id) => exportSession(opts.opencode, dir, id, cwd, opts.timeoutMs));
  const sessions = [main, ...children];
  const total = { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0, prompt: 0, generated: 0, total: 0 };
  for (const s of sessions) {
    if (!s.cumulative) continue;
    for (const k of Object.keys(total)) total[k] += s.cumulative[k];
  }

  result.correct = cond.check(finalText);
  result.mainSteps = main.steps ? main.steps.length : null;
  result.mainPeakPrompt = main.peakPrompt || 0;
  result.main = main.cumulative || null;
  result.mainTools = (main.tools || []).map((t) => ({ name: t.name, status: t.status, input: t.input, error: t.error }));
  result.children = children.map((c) => ({
    id: c.id,
    title: c.title,
    agent: c.agent,
    steps: c.steps ? c.steps.length : null,
    peakPrompt: c.peakPrompt || 0,
    cumulative: c.cumulative || null,
    tools: (c.tools || []).map((t) => ({ name: t.name, status: t.status, input: t.input, error: t.error })),
    finalText: (c.texts || []).slice(-1)[0] || ''
  }));
  result.total = total;
  return result;
}

function aggregate(rows, conditions) {
  const groups = {};
  for (const cond of conditions) {
    groups[cond.id] = {};
    for (const profile of ['native', 'quorum']) {
      const all = rows.filter((r) => r.condition === cond.id && r.profile === profile);
      const ok = all.filter((r) => r.ok && r.total);
      groups[cond.id][profile] = {
        runs: all.length,
        okRuns: ok.length,
        correctRuns: ok.filter((r) => r.correct).length,
        medianPromptTokens: median(ok.map((r) => r.total.prompt)),
        medianTotalTokens: median(ok.map((r) => r.total.total)),
        medianElapsedMs: median(ok.map((r) => r.elapsedMs)),
        medianMainPeakPrompt: median(ok.map((r) => r.mainPeakPrompt))
      };
    }
    const native = groups[cond.id].native.medianPromptTokens;
    const quorum = groups[cond.id].quorum.medianPromptTokens;
    groups[cond.id].promptDeltaPct = native && quorum != null
      ? Math.round(((quorum - native) / native) * 1000) / 10
      : null;
  }
  return groups;
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(String(e.message || e));
    usage();
    process.exit(2);
  }
  if (opts.help) {
    usage();
    return;
  }
  for (const key of ['nativeHome', 'quorumHome', 'model']) {
    if (!opts[key]) {
      console.error(`Missing required --${key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}`);
      usage();
      process.exit(2);
    }
  }
  if (!Number.isInteger(opts.repeats) || opts.repeats < 1) {
    console.error('--repeats must be a positive integer');
    process.exit(2);
  }
  const selected = CONDITIONS.filter((c) => opts.conditions.includes(c.id));
  if (!selected.length || selected.length !== opts.conditions.length) {
    console.error(`--conditions must list one or more of: ${CONDITIONS.map((c) => c.id).join(',')}`);
    process.exit(2);
  }
  for (const [name, dir] of [['native', opts.nativeHome], ['quorum', opts.quorumHome]]) {
    if (!fs.existsSync(dir)) {
      console.error(`${name} profile directory does not exist: ${dir}`);
      process.exit(2);
    }
  }
  const versionRun = runOpenCode(opts.opencode, ['--version'], { ...process.env }, process.cwd(), 30000);
  const opencodeVersion = (versionRun.stdout || versionRun.stderr || '').trim().split(/\r?\n/)[0] || null;

  const rows = [];
  for (const cond of selected) {
    for (const profile of ['native', 'quorum']) {
      const dir = profile === 'native' ? opts.nativeHome : opts.quorumHome;
      for (let repeat = 1; repeat <= opts.repeats; repeat++) {
        const row = runOnce(cond, profile, opts, dir);
        rows.push(row);
        console.log(`${cond.id} ${profile} #${repeat}: ok=${row.ok} correct=${row.correct} elapsedMs=${row.elapsedMs} prompt=${row.total ? row.total.prompt : '-'} total=${row.total ? row.total.total : '-'} text=${JSON.stringify(row.finalText)}`);
        if (!row.ok) {
          console.log(`  status=${row.runStatus} stderr=${row.stderrTail}`);
          break;
        }
      }
    }
  }

  const result = {
    meta: {
      startedAt: new Date().toISOString(),
      model: opts.model,
      opencodeVersion,
      repeats: opts.repeats,
      conditions: selected.map((c) => ({ id: c.id, prompt: c.prompt })),
      profileHomes: {
        native: path.basename(path.resolve(opts.nativeHome)),
        quorum: path.basename(path.resolve(opts.quorumHome))
      },
      note: 'Prompt tokens are input + cache read as reported by OpenCode step token counts. Routing conditions can use a child session; totals include main + child sessions.'
    },
    aggregates: aggregate(rows, selected),
    rows
  };
  fs.writeFileSync(opts.out, JSON.stringify(result, null, 2));
  console.log('\nMedians (prompt tokens / total tokens / elapsed ms / correct):');
  for (const cond of selected) {
    for (const profile of ['native', 'quorum']) {
      const a = result.aggregates[cond.id][profile];
      console.log(`  ${cond.id.padEnd(9)} ${profile.padEnd(6)} ${String(a.medianPromptTokens).padStart(8)} / ${String(a.medianTotalTokens).padStart(8)} / ${String(a.medianElapsedMs).padStart(6)} ms / ${a.correctRuns}/${a.okRuns}`);
    }
    console.log(`  ${cond.id.padEnd(9)} quorum vs native prompt median: ${result.aggregates[cond.id].promptDeltaPct > 0 ? '+' : ''}${result.aggregates[cond.id].promptDeltaPct}%`);
  }
  console.log(`\nSaved ${opts.out}`);
  const failed = rows.some((r) => !r.ok);
  if (failed) process.exitCode = 1;
}

main();
