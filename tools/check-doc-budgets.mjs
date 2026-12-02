#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

const ignoredDirs = new Set([
  'node_modules',
  '.git',
  'target',
  'dist',
  '.next',
  'coverage',
  '.firebase',
  'out',
  'playwright-report',
  'test-results',
  'public/pdfjs',
]);

const rules = [
  { pattern: /^AGENTS\.md$/, maxBytes: 6144, label: 'AGENTS.md <= 6 KB' },
  { pattern: /^CLAUDE\.md$/, maxBytes: 6144, label: 'CLAUDE.md <= 6 KB' },
  { pattern: /^PLAN\.md$/, maxBytes: 40960, label: 'PLAN.md <= 40 KB' },
  { pattern: /^BACKLOG\.md$/, maxBytes: 40960, label: 'BACKLOG.md <= 40 KB' },
  { pattern: /^\.scrum-team\/status\.md$/, maxBytes: 8192, label: '.scrum-team/status.md <= 8 KB' },
  { pattern: /^\.agents\/skills\/scrum-[^/]+\/.*\.md$/, maxBytes: 16384, label: 'Scrum skill pages <= 16 KB' },
  { pattern: /^docs\/designs\/[^/]+\.md$/, maxBytes: 65536, label: 'docs/designs/*.md <= 64 KB' },
  { pattern: /^specs\/[^/]+\.md$/, maxBytes: 24576, label: 'specs/*.md <= 24 KB' },
];

function collectFiles(dir, relBase = '') {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    if (ignoredDirs.has(entry.name) || ignoredDirs.has(rel)) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, rel));
    } else if (entry.isFile()) {
      results.push({ full, rel });
    }
  }
  return results;
}

const files = collectFiles(root);
let failures = 0;
let checked = 0;

for (const { full, rel } of files) {
  for (const rule of rules) {
    if (rule.pattern.test(rel)) {
      const size = fs.statSync(full).size;
      checked++;
      if (size > rule.maxBytes) {
        console.error(`FAIL: ${rel} is ${size} bytes (budget: ${rule.maxBytes} bytes — ${rule.label})`);
        failures++;
      } else {
        console.log(`PASS: ${rel} (${size}/${rule.maxBytes} bytes)`);
      }
    }
  }
}

if (checked === 0) {
  console.log('WARN: No governed budget files found to check.');
}

if (failures > 0) {
  console.error(`\nDocument budget check failed with ${failures} violation(s).`);
  process.exit(1);
}

console.log(`\nDocument budget check passed (${checked} file(s) checked, 0 FAIL).`);
