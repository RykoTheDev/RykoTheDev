// Fails if README.md points at a local file that does not exist.
import { readFileSync, existsSync } from 'node:fs';

const file = process.argv[2] ?? 'README.md';
const text = readFileSync(file, 'utf8');
const targets = [
  ...[...text.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]),
  ...[...text.matchAll(/\b(?:src|srcset|href)="([^"]+)"/g)].map((m) => m[1]),
];
const local = [...new Set(targets)].filter((t) => !/^(https?:|mailto:|#)/.test(t)).map((t) => t.replace(/^\.\//, '').split('#')[0]);

let missing = 0;
for (const path of local) {
  const ok = existsSync(path);
  console.log(`${ok ? 'ok     ' : 'MISSING'} ${path}`);
  if (!ok) missing++;
}
if (missing) process.exit(1);
