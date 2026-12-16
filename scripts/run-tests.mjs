import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

function collectTestFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectTestFiles(full));
    } else if (entry.name.endsWith('.test.ts') || entry.name.endsWith('.test.tsx')) {
      out.push(full);
    }
  }
  return out;
}

const files = ['src', 'antenna-museum'].flatMap(dir => collectTestFiles(path.resolve(dir))).sort();
if (files.length === 0) {
  console.error('No test files found.');
  process.exit(1);
}

console.log(`Running ${files.length} test suites...`);
const result = spawnSync(
  process.execPath,
  ['--import', 'tsx', '--test', ...files],
  { stdio: 'inherit' },
);
process.exit(result.status ?? 1);
