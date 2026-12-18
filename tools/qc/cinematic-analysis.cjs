#!/usr/bin/env node
// Deterministic editorial/continuity analysis. It suggests review points; it never rewrites story choices.
const fs = require('fs');
const path = require('path');
const file = process.argv[2];
if (!file) { console.error('Usage: node tools/qc/cinematic-analysis.cjs <episode.json> [report.json]'); process.exit(2); }
const episode = JSON.parse(fs.readFileSync(file, 'utf8'));
const shots = episode.shots || [];
// CAST is the engine's built-in character registry; episode.cast only contains episode overrides.
// Validate against both so default characters (including `hero`) are not falsely reported missing.
const castSource = fs.readFileSync(path.join(__dirname, '../../src/cast.ts'), 'utf8');
const baseCastIds = new Set([...castSource.matchAll(/^\s{2}([A-Za-z][A-Za-z0-9_]*):\s*\{/gm)].map(m => m[1]));
const episodeCastIds = new Set(Object.keys(episode.cast || {}));
const findings = [];
const MOVE_BANK = {
  establishing: ['craneUp','pullOut','truckL','truckR','orbitL','orbitR','drift'],
  wide: ['craneUp','pullOut','truckL','truckR','orbitL','orbitR','track','drift'],
  full: ['track','craneUp','pullOut','truckL','truckR','orbitL','orbitR','drift'],
  medium: ['pushIn','pullOut','track','truckL','truckR','orbitL','orbitR','drift'],
  close: ['pushIn','crashIn','truckL','truckR','orbitL','orbitR','drift'],
  xclose: ['pushIn','crashIn','orbitL','orbitR','truckL','drift'],
  insert: ['pushIn','crashIn','drift','craneDown'],
};
const stableHash = value => {
  let h = 2166136261;
  for (let i=0;i<value.length;i++) { h ^= value.charCodeAt(i); h = Math.imul(h,16777619); }
  return h >>> 0;
};
const planAutoMove = (shot, previousMove) => {
  const size = shot.camera?.shot || 'medium';
  const bank = [...(MOVE_BANK[size] || MOVE_BANK.medium)];
  if ((shot.actors || []).length >= 3 && (size === 'wide' || size === 'establishing')) bank.unshift('orbitL','orbitR','truckL','truckR');
  const start = stableHash(`${shot.id || 'shot'}|${size}|${Math.max(1,(shot.actors || []).length)}`) % bank.length;
  for (let i=0;i<bank.length;i++) { const candidate=bank[(start+i)%bank.length]; if(candidate!==previousMove) return candidate; }
  return bank[start];
};
const add = (severity, category, shotIndex, message, evidence = null) => findings.push({ severity, category, shot: shotIndex + 1, shotId: shots[shotIndex]?.id || null, message, evidence });
const sizes = new Map();
const cameraMoves = new Map();
let runSize = null, runStart = 0, runLength = 0;
let runMove = null, moveStart = 0, moveLength = 0;
for (let i = 0; i < shots.length; i++) {
  const shot = shots[i];
  if (shot.kind !== '3d' && shot.kind !== undefined) { runSize = null; runLength = 0; runMove = null; moveLength = 0; continue; }
  const size = shot.camera?.shot || 'unspecified';
  const authoredMove = shot.camera?.move || 'static';
  const previousMove = i > 0 ? (shots[i - 1]._qcResolvedMove || shots[i - 1].camera?.move || 'static') : undefined;
  const move = authoredMove === 'auto' ? planAutoMove(shot, previousMove) : authoredMove;
  shot._qcResolvedMove = move;
  sizes.set(size, (sizes.get(size) || 0) + 1);
  cameraMoves.set(move, (cameraMoves.get(move) || 0) + 1);
  if (size === runSize) runLength++;
  else { if (runLength >= 4) add('warn','shot-variety',runStart,`${runLength} consecutive 3D shots use the same ${runSize} shot size; review pacing and coverage.`,{ length:runLength,size:runSize,lastShot:i }); runSize=size; runStart=i; runLength=1; }
  if (move === runMove) moveLength++;
  else { if (moveLength >= 6 && runMove === 'static') add('warn','camera-variety',moveStart,`${moveLength} consecutive shots use a static camera; verify that this is intentional.`,{length:moveLength,move:runMove,lastShot:i}); runMove=move; moveStart=i; moveLength=1; }
  // Continuity: every referenced actor must exist in the stable episode cast.
  for (const actor of shot.actors || []) if (!baseCastIds.has(actor.id) && !episodeCastIds.has(actor.id)) add('error','character-continuity',i,`Actor "${actor.id}" is not defined in the engine CAST registry or episode.cast.`);
  for (const prop of shot.props || []) if (prop.type && typeof prop.type !== 'string') add('error','prop-continuity',i,'Prop type is not a string.');
}
if (runLength >= 4) add('warn','shot-variety',runStart,`${runLength} consecutive 3D shots use the same ${runSize} shot size; review pacing and coverage.`,{length:runLength,size:runSize});
if (moveLength >= 6 && runMove === 'static') add('warn','camera-variety',moveStart,`${moveLength} consecutive shots use a static camera; verify that this is intentional.`,{length:moveLength,move:runMove});
const total3d = shots.filter(s=>s.kind !== 'card').length;
const autoCameraMoveCount = shots.filter(s => s.kind !== 'card' && s.camera?.move === 'auto').length;
const report = { tool:'ODDCHASER Cinematic Director Analysis', episode:episode.slug, shotCount:shots.length, threeDShotCount:total3d, autoCameraMoveCount, shotSizeDistribution:Object.fromEntries(sizes), cameraMoveDistribution:Object.fromEntries(cameraMoves), summary:{ errors:findings.filter(f=>f.severity==='error').length, warnings:findings.filter(f=>f.severity==='warn').length, requiresHumanReview:findings.some(f=>f.severity==='warn') }, findings };
const output = process.argv[3] || path.join(path.dirname(file),'cinematic-analysis.json');
fs.writeFileSync(output,JSON.stringify(report,null,2));
console.log(`CINEMATIC ANALYSIS — ${report.summary.errors?'FAIL':'PASS'} | ${total3d} 3D shots | ${report.summary.errors} errors | ${report.summary.warnings} editorial review notes`);
for (const f of findings) console.log(`${f.severity.toUpperCase()} [${f.category}] #${f.shot} ${f.message}`);
console.log(`Report: ${output}`);
process.exit(report.summary.errors ? 1 : 0);
