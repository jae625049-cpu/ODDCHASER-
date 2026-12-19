#!/usr/bin/env node
/**
 * Enforces the non-negotiable character identity contract.
 * Visual character construction and cast appearance sources are pinned to Git blob SHAs.
 * Acting, timing, pose and animation improvements belong in separate systems.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LOCK = path.join(ROOT, 'data', 'engine', 'character-design-lock.json');
const lock = JSON.parse(fs.readFileSync(LOCK, 'utf8'));
const failures = [];

for (const [file, expected] of Object.entries(lock.protectedFiles || {})) {
  const result = spawnSync('git', ['rev-parse', `HEAD:${file}`], { cwd: ROOT, encoding: 'utf8' });
  if (result.status !== 0) {
    failures.push(`${file}: unable to read tracked Git blob SHA (${result.stderr.trim()})`);
    continue;
  }
  const actual = result.stdout.trim();
  if (actual !== expected) failures.push(`${file}: protected design source changed (expected ${expected}, got ${actual})`);
  else console.log(`PASS character design lock — ${file}`);
}

if (failures.length) {
  console.error('CHARACTER DESIGN LOCK — FAIL');
  for (const failure of failures) console.error(` - ${failure}`);
  console.error('Do not update this lock to silence the failure. Preserve character identity; move improvements into animation/acting systems.');
  process.exit(1);
}
console.log(`CHARACTER DESIGN LOCK — PASS (${Object.keys(lock.protectedFiles || {}).length} protected sources)`);
