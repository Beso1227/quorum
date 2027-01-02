#!/usr/bin/env node
'use strict';

// Thin cross-platform wrapper. The shell and PowerShell installers in
// install/ remain the single source of truth for installation behavior.

const { spawnSync } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const VERSION = require(path.join(ROOT, 'package.json')).version;

const HELP = `Quorum v${VERSION}

Install the Quorum skill into a supported coding agent.

Platforms: Windows, macOS, Linux; other OSes work when bash or PowerShell 7
(pwsh) is available alongside Node.js 22+. The CLI picks PowerShell on Windows
and bash on macOS/Linux, falling back to the other shell when needed.

Usage:
  npx @bhany_24/quorum [options]
  npx @bhany_24/quorum@latest [options]         (force newest published version)
  npx --yes --allow-git=all github:Beso1227/quorum [options]   (install from GitHub)
  npx @bhany_24/quorum skills <command> [options]               (local skill vault & manager)

Options (all optional; missing values are asked interactively):
  --local              Install into the current project only
  --global             Install into the global user location
  --agent NAME         opencode | codex | claude-code | cursor | windsurf |
                       gemini-cli | github-copilot | cline | roo-code, or any
                       other CLI agent id (lowercase letters, digits, . _ -)
  --dest PATH          Custom install directory for any CLI agent (requires
                       --agent NAME; overrides the computed destination)
  --all                Install into all detected supported agents
  --project PATH       Project directory for local installs (default: cwd)
  --companions LIST    plannotator | cloudflare | context7 | codegraph |
                       both (Plannotator + Cloudflare) | all | none | existing,
                       or a comma-separated list of companion ids
  --yes                Non-interactive: accept detected defaults
  --update             Back up, then reinstall (keeps the last 3 backups)
  --status             Show installed versions/paths and latest available
  --check-update       Compare installed vs latest available (exit 10 if update available)
  --rollback           Restore the most recent backup for selected agent(s)
  --offline            With --status/--check-update: skip latest-version check
  --uninstall          Remove Quorum-owned installation files
  --help               Show this help
  --version            Show the CLI package version

Examples:
  npx --yes --allow-git=all github:Beso1227/quorum --local --agent opencode --companions none --yes
  npx --yes --allow-git=all github:Beso1227/quorum --global --all --companions both --yes
  npx --yes --allow-git=all github:Beso1227/quorum --global --all --companions all --yes
  npx --yes --allow-git=all github:Beso1227/quorum --local --agent my-cli --dest ./.my-cli/skills/quorum --companions none --yes
  npx --yes --allow-git=all github:Beso1227/quorum --status
  npx --yes --allow-git=all github:Beso1227/quorum --check-update
  npx --yes --allow-git=all github:Beso1227/quorum --update --global --agent opencode --yes
  npx --yes --allow-git=all github:Beso1227/quorum --rollback --global --agent opencode --yes
  npx @bhany_24/quorum skills setup --agent opencode --yes
  npx @bhany_24/quorum skills host status
  npx @bhany_24/quorum skills list

Companions are optional and use their own official integrations; this
installer never downloads or executes companion code silently.

Skills:
  The 'skills' subcommand is a pro skill manager that discovers and manages
  skills in place across global, project-local, and custom roots
  (native-first by default). An opt-in local vault lives at
  ~/.quorum/skill-vault (--vault). Run 'npx @bhany_24/quorum skills --help'
  for all commands. Mutating commands preview by default and require --yes.
`;

const argv = process.argv.slice(2);
if (argv[0] === 'skills') {
  const cli = require(path.join(ROOT, 'lib/skills/cli.js'));
  try {
    process.exitCode = cli.run(argv.slice(1)) || 0;
  } catch (err) {
    process.stderr.write(`[Quorum skills] Error: ${err && err.message ? err.message : String(err)}\n`);
    process.exitCode = 1;
  }
  return;
}
if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
  process.stdout.write(HELP);
  process.exit(0);
}
if (argv.includes('--version') || argv.includes('-v')) {
  process.stdout.write(`${VERSION}\n`);
  process.exit(0);
}

const FLAG_MAP = {
  '--local': '-Local',
  '--global': '-Global',
  '--agent': '-Agent',
  '--dest': '-Dest',
  '--all': '-All',
  '--project': '-Project',
  '--companions': '-Companions',
  '--yes': '-Yes',
  '--update': '-Update',
  '--status': '-Status',
  '--check-update': '-CheckUpdate',
  '--rollback': '-Rollback',
  '--offline': '-Offline',
  '--uninstall': '-Uninstall'
};
const VALUE_FLAGS = new Set(['--agent', '--project', '--companions', '--dest']);

function toPowerShellArgs(args) {
  const out = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--help' || a === '-h') {
      out.push('-Help');
    } else if (Object.prototype.hasOwnProperty.call(FLAG_MAP, a)) {
      out.push(FLAG_MAP[a]);
      if (VALUE_FLAGS.has(a) && i + 1 < args.length) {
        out.push(args[i + 1]);
        i += 1;
      }
    } else {
      out.push(a);
    }
  }
  return out;
}

const isWindows = process.platform === 'win32';
const scriptSh = path.join(ROOT, 'install', 'install.sh');
const scriptPs = path.join(ROOT, 'install', 'install.ps1');
const psArgs = isWindows
  ? ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPs, ...toPowerShellArgs(argv)]
  : ['-NoProfile', '-File', scriptPs, ...toPowerShellArgs(argv)];

// Ordered fallback chain so the CLI works across Windows, macOS, Linux, WSL,
// Git Bash, PowerShell 5.1, and PowerShell 7 (pwsh) without hard failures.
const candidates = [];
if (isWindows) {
  candidates.push({ command: 'powershell.exe', args: psArgs });
  candidates.push({ command: 'pwsh', args: psArgs });
  candidates.push({ command: 'pwsh.exe', args: psArgs });
  candidates.push({ command: 'bash', args: [scriptSh.replace(/\\/g, '/'), ...argv] });
} else {
  candidates.push({ command: 'bash', args: [scriptSh, ...argv] });
  candidates.push({ command: 'pwsh', args: psArgs });
  candidates.push({ command: 'pwsh.exe', args: psArgs });
}

const envTimeoutMs = Number(process.env.QUORUM_INSTALLER_TIMEOUT_MS);
const installerTimeoutMs = Number.isFinite(envTimeoutMs) && envTimeoutMs > 0 ? envTimeoutMs : 600000;
for (const candidate of candidates) {
  const result = spawnSync(candidate.command, candidate.args, {
    stdio: 'inherit',
    cwd: process.cwd(),
    timeout: installerTimeoutMs
  });
  if (result.error) {
    if (result.error.code === 'ETIMEDOUT') {
      process.stderr.write(
        `[Quorum] Installer timed out after ${installerTimeoutMs}ms (${candidate.command}); raise the limit with QUORUM_INSTALLER_TIMEOUT_MS if needed.\n`
      );
      process.exit(1);
    }
    if (result.error.code === 'ENOENT') {
      continue;
    }
    process.stderr.write(`[Quorum] Could not run the installer (${candidate.command}): ${result.error.message}\n`);
    process.exit(1);
  }
  process.exit(result.status == null ? 1 : result.status);
}

process.stderr.write(
  `[Quorum] Could not run the installer: no supported shell found (tried ${candidates.map((c) => c.command).join(', ')}).\n` +
    '[Quorum] Install bash or PowerShell 7 (pwsh), or run the installer script directly from install/.\n'
);
process.exit(1);
