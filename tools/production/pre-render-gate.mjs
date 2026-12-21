// Strict pre-render gate. It validates the selected episode's structural invariants and runs
// the project's existing deterministic QC suites; it never converts errors into warnings.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const slug = process.argv[2];
if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Usage: node tools/production/pre-render-gate.mjs <episode-slug>');
const root = process.cwd();
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const epFile = path.join(root, 'public', 'episodes', slug, 'episode.json');
const timeFile = path.join(root, 'public', 'episodes', slug, 'timing.json');
for (const file of [epFile, timeFile]) if (!fs.existsSync(file)) throw new Error(`Missing ${path.relative(root, file)}`);
const ep = readJson(epFile), timing = readJson(timeFile);
const errors = [];
if (!Array.isArray(ep.shots) || ep.shots.length === 0) errors.push('episode.shots must be a non-empty array');
if (!Array.isArray(timing.shots) || timing.shots.length !== ep.shots?.length) errors.push('episode/timing shot count mismatch');
if (Number(ep.fps) !== 60 || Number(timing.fps) !== 60) errors.push('both episode and timing must be 60 FPS');
if (!Number.isFinite(Number(timing.total)) || Number(timing.total) <= 0) errors.push('timing.total must be positive');
let cursor = 0;
for (let i = 0; i < (timing.shots || []).length; i++) {
  const shot = timing.shots[i];
  const start = Number(shot.start), dur = Number(shot.dur);
  if (!Number.isFinite(start) || !Number.isFinite(dur) || start < 0 || dur <= 0) errors.push(`invalid timing at shot ${i + 1}`);
  if (i && Math.abs(start - cursor) > Math.max(0.05, 1 / 60 + 0.005)) errors.push(`timeline gap/overlap before shot ${i + 1}`);
  cursor = start + dur;
}
if (timing.shots?.length && Math.abs(cursor - Number(timing.total)) > Math.max(0.05, 1 / 60 + 0.005)) errors.push('last shot does not end at timing.total');
for (let i = 0; i < (ep.shots || []).length; i++) {
  const shot = ep.shots[i];
  if (!shot || typeof shot !== 'object') { errors.push(`shot ${i + 1} is not an object`); continue; }
  if (!String(shot.vo || '').trim()) errors.push(`shot ${i + 1} has no narration text`);
}
if (errors.length) {
  console.error(JSON.stringify({ status: 'BLOCKED', slug, errors }, null, 2));
  process.exit(2);
}
const suites = [
  ['smart-layout', 'tools/qc/smart-layout-selftest.cjs'],
  ['seated-ik-static', 'tools/qc/seated-ik-static-selftest.mjs'],
  ['speech-visemes-and-secondary-motion', 'tools/qc/speech-selftest.mjs'],
  ['grounded-gait-foot-plant', 'tools/qc/gait-foot-plant-selftest.mjs'],
  ['camera-plan', 'tools/qc/camera-plan-selftest.cjs'],
  ['crowd-layout', 'tools/qc/crowd-layout-selftest.cjs'],
  ['universal-library', 'tools/qc/universal-library-selftest.mjs'],
  ['world-packs', 'tools/qc/world-pack-selftest.mjs'],
  ['asset-catalog', 'tools/qc/asset-catalog-selftest.mjs'],
  ['scene-repair', 'tools/qc/scene-repair-selftest.cjs'],
  ['furniture-layout', 'tools/qc/furniture-layout-selftest.cjs'],
  ['episode-assets', 'tools/qc/asset-integrity.mjs', slug],
  ['cinematic-analysis', 'tools/qc/cinematic-analysis.cjs', epFile],
  ['room-aware-director', 'tools/qc/room-aware-director-selftest.mjs'],
];
const results = [];
for (const [name, script, ...args] of suites) {
  const run = spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8' });
  results.push({ name, status: run.status === 0 ? 'PASS' : 'FAIL', exitCode: run.status, stdout: run.stdout?.slice(-5000) || '', stderr: run.stderr?.slice(-3000) || '' });
  if (run.status !== 0) break;
}
const report = { status: results.every(r => r.status === 'PASS') && results.length === suites.length ? 'PASS_STATIC_PRE_RENDER_GATE' : 'BLOCKED', slug, createdAt: new Date().toISOString(), shotCount: ep.shots.length, fps: 60, durationSeconds: Number(timing.total), suites: results, note: 'Static/deterministic gate only. Dynamic runtime tests, browser audit, preview playback and final render remain separate mandatory gates.' };
fs.mkdirSync(path.join(root, 'out', 'qc'), { recursive: true });
fs.writeFileSync(path.join(root, 'out', 'qc', `${slug}-pre-render-gate.json`), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
if (report.status !== 'PASS_STATIC_PRE_RENDER_GATE') process.exit(1);
