#!/usr/bin/env node
// quorum-skills-runtime:owned
'use strict';

const fs = require('fs');
const path = require('path');

function loadCli() {
  const candidates = [
    path.join(__dirname, '..', 'lib', 'skills', 'cli.js'),
    path.join(__dirname, '..', 'lib', 'quorum-skills', 'skills', 'cli.js')
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return require(candidate);
  }
  process.stderr.write(
    '[Quorum skills] Error: manager modules are missing. Reinstall Quorum (installer copies the runtime) or run from the package: npx @bhany_24/quorum skills --help\n'
  );
  process.exit(1);
}

const cli = loadCli();
cli.main(process.argv.slice(2));
