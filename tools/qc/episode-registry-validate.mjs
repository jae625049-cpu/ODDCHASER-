// Fast gate: validates an episode.json against the REAL runtime registries (sets, marks, poses, cards, SFX...)
// exactly as the Remotion composition does in calculateMetadata. Fails (exit 1) on any problem.
// Usage: node tools/qc/episode-registry-validate.mjs <slug> [--selftests]
import fs from 'node:fs';
import path from 'node:path';
import { loadTs, ROOT } from './node-harness.mjs';

const args = process.argv.slice(2);
const slug = args.find(x => !x.startsWith('--'));
const flags = args.filter(x => x.startsWith('--'));
if (!slug && !flags.includes('--selftests')) { console.error('usage: node tools/qc/episode-registry-validate.mjs <episode-slug> | --selftests'); process.exit(2); }
const mod = await loadTs('src/episode/registry-check.ts');
let failed = 0;
if (flags.includes('--selftests')) {
  const res = mod.runSelfTests();
  for (const r of res) if (!r.pass) console.log(`SELFTEST FAIL  ${r.name} — ${r.detail}`);
  console.log(`engine self-tests (Node, no browser): ${res.filter(r => r.pass).length}/${res.length}`);
  failed += res.filter(r => !r.pass).length;
}
if (slug) {
  const file = path.join(ROOT, 'public', 'episodes', slug, 'episode.json');
  if (!fs.existsSync(file)) throw new Error(`Episode input not found: ${file}`);
  const problems = mod.validate(JSON.parse(fs.readFileSync(file, 'utf8')));
  problems.slice(0, 50).forEach(p => console.log(' - ' + p));
  console.log(`episode registry validation (${slug}): ${problems.length} problem(s)`);
  failed += problems.length;
}
process.exit(failed ? 1 : 0);
