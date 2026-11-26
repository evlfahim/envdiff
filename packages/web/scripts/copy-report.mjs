#!/usr/bin/env node
// Copies a EnvDiff JSON report into packages/web/dist so the static viewer can fetch it.
// Usage: node scripts/copy-report.mjs <report.json> [dest-name]
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = process.argv[2];
if (!src) {
  console.error('Usage: node scripts/copy-report.mjs <report.json> [dest-name]');
  process.exit(2);
}
const srcPath = resolve(src);
if (!existsSync(srcPath)) {
  console.error(`Error: report not found: ${srcPath}`);
  process.exit(2);
}
let parsed;
try {
  parsed = JSON.parse(readFileSync(srcPath, 'utf8'));
} catch (err) {
  console.error(`Error: ${srcPath} is not valid JSON: ${err.message}`);
  process.exit(2);
}
if (typeof parsed !== 'object' || parsed === null || typeof parsed.title !== 'string') {
  console.error(`Error: ${srcPath} does not look like an EnvDiff report (missing title)`);
  process.exit(2);
}
const destName = process.argv[3] ?? 'report.json';
if (destName.includes('/') || destName.includes('\\') || destName.includes('..')) {
  console.error('Error: dest-name must be a plain file name');
  process.exit(2);
}
const distDir = fileURLToPath(new URL('../dist', import.meta.url));
mkdirSync(distDir, { recursive: true });
const dest = resolve(distDir, destName);
copyFileSync(srcPath, dest);
console.log(`Copied ${basename(srcPath)} -> ${dest}`);
console.log(`Serve with: npx serve packages/web/dist  (then open /?report=${destName})`);
