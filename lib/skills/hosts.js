// quorum-skills-runtime:owned
'use strict';

const path = require('path');
const { getHome } = require('./util');

function globalSkillRoots(home) {
  const h = home || getHome();
  return [
    { path: path.join(h, '.config', 'opencode', 'skills'), host: 'opencode' },
    { path: path.join(h, '.claude', 'skills'), host: 'claude-code-compat' },
    { path: path.join(h, '.agents', 'skills'), host: 'agents-compat' },
    { path: path.join(h, '.codex', 'skills'), host: 'codex' },
    { path: path.join(h, '.gemini', 'skills'), host: 'gemini-cli' },
    { path: path.join(h, '.config', 'github-copilot', 'skills'), host: 'github-copilot' }
  ];
}

function opencodePaths(home) {
  const h = home || getHome();
  const cfg = path.join(h, '.config', 'opencode');
  return {
    id: 'opencode',
    configDir: cfg,
    managerSkillDir: path.join(cfg, 'skills', 'quorum-skill-manager'),
    managerSkillFile: path.join(cfg, 'skills', 'quorum-skill-manager', 'SKILL.md'),
    routerAgentFile: path.join(cfg, 'agents', 'quorum-skill-router.md'),
    pluginFile: path.join(cfg, 'plugins', 'quorum-skill-router.js')
  };
}

function genericPaths(opts) {
  const flags = opts || {};
  return {
    id: 'generic',
    managerSkillDir: flags.skillDir || null,
    managerSkillFile: flags.skillDir ? path.join(flags.skillDir, 'quorum-skill-manager', 'SKILL.md') : null,
    instructionsFile: flags.instructionsFile || null,
    ruleFile: flags.ruleFile || null
  };
}

module.exports = { globalSkillRoots, opencodePaths, genericPaths };
