// Safe, mechanical repair of audit findings. Currently repairs ONLY [jumpcut] errors by removing the forced
// `cut:"cut"` (the audit's own recommendation), so the shot flows instead. Everything else is reported, never guessed.
// Usage: node tools/qa.cjs audit <slug> > audit.txt; node tools/production/apply-audit-repairs.mjs <slug> audit.txt
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const [slug, auditFile] = process.argv.slice(2);
if (!slug || !auditFile) { console.error('usage: apply-audit-repairs.mjs <slug> <audit-output.txt>'); process.exit(2); }
const file = path.join(ROOT, 'public', 'episodes', slug, 'episode.json');
const ep = JSON.parse(fs.readFileSync(file, 'utf8'));
const idx = [...fs.readFileSync(auditFile, 'utf8').matchAll(/^ERROR\s+#(\d+)\s+\S+\s+\[jumpcut\]/gm)].map(m => Number(m[1]));
const fixed = [];
for (const i of new Set(idx)) if (ep.shots[i] && ep.shots[i].cut === 'cut') { fs.copyFileSync(file, file + '.bak'); delete ep.shots[i].cut; fixed.push(i); }
fs.writeFileSync(file, JSON.stringify(ep, null, 2) + '\n');
console.log(JSON.stringify({ slug, jumpcutRepairs: fixed, note: 'narration, timing and all other fields untouched; re-run the audit' }));
