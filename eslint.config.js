'use strict';

// Dev-only lint gate for the CommonJS core (lib/, bin/, tests/).
// no-undef is an error: it catches missing-import regressions.
// no-unused-vars stays a warning: pre-existing unused imports (e.g. the
// per-module require blocks in lib/skills/cli-*.js) are visible debt, not
// silently ignored, but do not block CI until cleaned up file-by-file.
const nodeGlobals = [
  'process',
  'console',
  'Buffer',
  '__dirname',
  '__filename',
  'module',
  'require',
  'exports',
  'setTimeout',
  'setInterval',
  'clearTimeout',
  'clearInterval',
  'setImmediate',
  'clearImmediate',
  'URL',
  'URLSearchParams',
  'fetch',
  'structuredClone',
  'queueMicrotask',
  'AbortController',
  'AbortSignal',
  'Event',
  'EventTarget'
];

module.exports = [
  {
    files: ['lib/**/*.js', 'bin/**/*.js', 'tests/**/*.js', 'eslint.config.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: Object.fromEntries(nodeGlobals.map((name) => [name, 'readonly']))
    },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }]
    }
  }
];
