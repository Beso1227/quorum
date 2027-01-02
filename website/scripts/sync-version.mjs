// Sync the three hardcoded website version copies from the root VERSION file:
// website/app/layout.tsx (JSON-LD softwareVersion), website/public/llms.txt,
// and website/components/Footer.tsx. Everything else reads VERSION/package.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const websiteDir = dirname(dirname(fileURLToPath(import.meta.url)));
const version = readFileSync(join(websiteDir, '..', 'VERSION'), 'utf8').trim();
if (!/^\d+\.\d+\.\d+/.test(version)) throw new Error(`Bad VERSION: ${version}`);

function sync(relPath, pattern, replacement) {
  const full = join(websiteDir, relPath);
  const before = readFileSync(full, 'utf8');
  if (!pattern.test(before)) throw new Error(`Version pattern not found in ${relPath}`);
  const after = before.replace(pattern, replacement);
  if (after !== before) {
    writeFileSync(full, after);
    console.log(`sync-version: ${relPath} -> ${version}`);
  }
}

sync('app/layout.tsx', /softwareVersion:\s*"[^"]*"/, `softwareVersion: "${version}"`);
sync('public/llms.txt', /^- Version: .*$/m, `- Version: ${version}`);
sync('components/Footer.tsx', />v[0-9]+\.[0-9]+\.[0-9]+</, `>v${version}<`);
