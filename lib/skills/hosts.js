// quorum-skills-runtime:owned
'use strict';

const path = require('path');
const { getHome } = require('./util');

// Global skill locations used by common agent hosts. Scope is 'global'.
function globalSkillRoots(home) {
  const h = home || getHome();
  return [
    { path: path.join(h, '.config', 'opencode', 'skills'), host: 'opencode' },
    { path: path.join(h, '.claude', 'skills'), host: 'claude-code-compat' },
    { path: path.join(h, '.agents', 'skills'), host: 'agents-compat' },
    { path: path.join(h, '.codex', 'skills'), host: 'codex' },
    { path: path.join(h, '.gemini', 'skills'), host: 'gemini-cli' },
    { path: path.join(h, '.config', 'github-copilot', 'skills'), host: 'github-copilot' },
    { path: path.join(h, '.cursor', 'skills'), host: 'cursor' },
    { path: path.join(h, '.windsurf', 'skills'), host: 'windsurf' },
    { path: path.join(h, '.roo', 'skills'), host: 'roo-code' },
    { path: path.join(h, '.cline', 'skills'), host: 'cline' }
  ];
}

// Project-local skill locations discovered relative to a project directory.
const PROJECT_SKILL_DIRS = [
  { dirs: ['.opencode', 'skills'], host: 'opencode' },
  { dirs: ['.claude', 'skills'], host: 'claude-code-compat' },
  { dirs: ['.agents', 'skills'], host: 'agents-compat' },
  { dirs: ['.codex', 'skills'], host: 'codex' },
  { dirs: ['.gemini', 'skills'], host: 'gemini-cli' },
  { dirs: ['.github', 'skills'], host: 'github-copilot' },
  { dirs: ['.cursor', 'skills'], host: 'cursor' },
  { dirs: ['.windsurf', 'skills'], host: 'windsurf' },
  { dirs: ['.roo', 'skills'], host: 'roo-code' },
  { dirs: ['.cline', 'skills'], host: 'cline' }
];

function projectSkillRoots(projectDir) {
  const base = projectDir || process.cwd();
  return PROJECT_SKILL_DIRS.map((entry) => ({
    path: path.join(base, ...entry.dirs),
    host: entry.host
  }));
}

function opencodePaths(home) {
  const h = home || getHome();
  const cfg = path.join(h, '.config', 'opencode');
  return {
    id: 'opencode',
    configDir: cfg,
    managerSkillDir: path.join(cfg, 'skills', 'quorum-skill-manager'),
    managerSkillFile: path.join(cfg, 'skills', 'quorum-skill-manager', 'SKILL.md'),
    quorumUpdateSkillDir: path.join(cfg, 'skills', 'quorum-update'),
    quorumUpdateSkillFile: path.join(cfg, 'skills', 'quorum-update', 'SKILL.md')
  };
}

function genericPaths(opts) {
  const flags = opts || {};
  return {
    id: 'generic',
    managerSkillDir: flags.skillDir || null,
    managerSkillFile: flags.skillDir ? path.join(flags.skillDir, 'quorum-skill-manager', 'SKILL.md') : null,
    quorumUpdateSkillFile: flags.skillDir ? path.join(flags.skillDir, 'quorum-update', 'SKILL.md') : null,
    instructionsFile: flags.instructionsFile || null,
    ruleFile: flags.ruleFile || null
  };
}

module.exports = { globalSkillRoots, projectSkillRoots, opencodePaths, genericPaths };
