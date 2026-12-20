#!/usr/bin/env node
// Static regression guard for the fixes requested by the latest Claude scene audit.
const fs = require('fs');
const path = require('path');
const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const episode = JSON.parse(read('tests/fixtures/engine-validation/episode.json'));
const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); };

// Four edits Claude identified as forced jump cuts, although the views are effectively continuous.
for (const n of [2, 7, 15, 34]) {
  const s = episode.shots[n - 1];
  check(s?.cut === 'flow', `shot ${n} (${s?.id}) must use a continuous camera flow, not a forced jump cut`);
}

// Two close-ups that clipped the top of the actor's head are now wider, chest-focused two-shots.
for (const n of [40, 96]) {
  const s = episode.shots[n - 1];
  const c = s?.camera || {};
  check(c.shot === 'medium', `shot ${n} must use a medium two-shot`);
  check(c.focus === 'chest', `shot ${n} must frame the pair at chest level`);
  check(Number(c.fov) >= 52, `shot ${n} FOV must be >=52 to protect both heads`);
  check(Array.isArray(c.target) && c.target.includes('hero') && c.target.includes('owner'), `shot ${n} must retain both story targets`);
}

// Grounding must compare against the original ground height, not the already lifted render root.
const actor = read('src/engine/actor.ts');
const audit = read('src/episode/audit.ts');
check(/groundY:\s*number/.test(actor), 'ActorState must retain the pre-lift groundY');
check(/const groundY\s*=\s*pos\[1\]/.test(actor), 'composeState must capture groundY before applying sole lift');
check(/a\.groundY\s*\+\s*\(b\.groundY\s*-\s*a\.groundY\)\s*\*\s*k/.test(actor), 'blendStates must interpolate groundY instead of lifted pos.y');
check(/if\s*\(s\.supportActive\)\s*continue/.test(audit), 'generic floor audit must defer supported actors to furniture-grounding checks');
check(/const ground\s*=\s*s\.groundY/.test(audit), 'generic floor audit must compare against ActorState.groundY');

// The layout decision must be used by each visible overlay renderer and their measured box must match.
const overlayLayer = read('src/episode/overlays.tsx');
const stat = read('src/overlays/Stat.tsx');
const title = read('src/overlays/TitleOverlay.tsx');
const stopwatch = read('src/overlays/Stopwatch.tsx');
const news = read('src/overlays/NewsBar.tsx');
check(/maxWidth=\{placement\.rect\.right-placement\.rect\.left\}/.test(overlayLayer), 'stat/title/stopwatch overlays must receive the solved max width');
check(/width:\s*maxWidth/.test(stat), 'financial stat callout must use the solved width');
check(/maxWidth\s*\/\s*Math\.max\(1,\s*chars/.test(title), 'title text must be fitted to the solved width');
check(/Math\.min\(400,\s*maxWidth\)/.test(stopwatch), 'stopwatch value strip must be fitted to the solved width');
check(/headlineAvailable\s*=\s*Math\.max\(120,\s*maxWidth\s*-\s*230\)/.test(news), 'news headline size must be bounded by the solved width');

// Prevent auto-generated arm swinging; all large gestures must be authored as explicit pose keys.
const rig = read('src/engine/rig.ts');
const idle = rig.match(/export function idleOffset[\s\S]*?\n}\n/);
const talk = rig.match(/export function talkOffset[\s\S]*?\n}\n/);
check(!!idle && !/armL\s*:|armR\s*:/.test(idle[0]), 'idleOffset must not invent arm gestures');
check(!!talk && /armL:\s*p\.armL/.test(talk[0]) && /armR:\s*p\.armR/.test(talk[0]), 'talkOffset must preserve the authored arm pose exactly');

// Cinematic director regression guards.
const director = read('src/episode/director.ts');
const scene = read('src/episode/scene.ts');
check((director.match(/function inRoom\(/g) || []).length === 1, 'director must have exactly one inRoom boundary helper');
check(/segmentHitsBox\(c\.pos,\s*c\.look/.test(director), 'camera director must check camera-to-subject sight lines');
check(/insideExpanded\(c\.pos/.test(director), 'camera director must reject lens positions inside registered geometry');
check(/const blockerCache = new WeakMap/.test(director), 'camera blocker geometry must be cached between frames');
check(/const yawOffsets = \[0, -9, 9, -18, 18, -36, 36, -58, 58, -80, 80\]/.test(director), 'camera search must include fine intermediate angles for smaller composition corrections');
check(/new Set\(rawPlan\.poses/.test(director), 'auto performance must de-duplicate repeated body gestures');
check(/actor\.path\?\.length/.test(director) && /actor\.hold/.test(director) && /actor\.contact/.test(director), 'auto acting must preserve authored mechanics for paths/props/contact');
check(/finalTargetsFor/.test(scene) && /directCameraPlacement\(correctionBase, def, finalTargetsFor\(res\.cam\), camSpec, finalPreference\)/.test(scene), 'camera director must include final head-facing actors in its sampled safety corrections');
check(/CameraCorrectionPreference/.test(director) && /continuityPenalty/.test(director) && /correctionPos\.distanceTo\(preference\.pos\) \* 48/.test(director), 'camera director must strongly prefer the previous safe correction lane over opposite-side candidates');
check(/const preferred: CamState/.test(director) && /preferredBlocker = bad\(preferred\)/.test(director), 'camera director must re-test and preserve the previous exact camera correction when that lane remains safe');
check(/const GRID = 1 \/ 60/.test(scene), 'camera avoidance must be resolved at the exact delivery frame rate');
check(/const decay = 0\.94/.test(scene) && /res = directCameraPlacement\(correctionBase/.test(scene), 'camera avoidance lane must release gradually after leaving geometry');
check(/const candidateAt = \(alpha: number\)/.test(scene) && /const exact = candidateAt\(1\)/.test(scene) && /for \(let iteration = 0; iteration < 10; iteration\+\+\)/.test(scene), 'camera smoothing must be projected back onto exact per-frame geometric and subject safety constraints');
check(/targetsFor: finalTargetsFor/.test(scene) && /current\.targetsFor\(cam\)/.test(scene), 'camera safety projection must recompute camera-facing actor poses at the blended lens');
check(/const flowStart = Boolean\(flow\?\.on && prevEnd && tt <= 1e-9\)/.test(scene) && /plannedPos = smoothPos\.clone\(\)\.multiplyScalar\(flowWeight\)/.test(scene), 'same-set camera flow must start at the outgoing camera and ease incoming lens corrections in gradually');
check(/allowSoftFrameOverflow = false/.test(director) && /initialFramePenalty < 0\.5 \|\| allowSoftFrameOverflow/.test(director), 'only the exact same-set flow boundary may preserve the prior framing while still blocking geometric collisions');
check(/for \(let index = previousKey \+ step; index <= key; index \+= step\)/.test(scene) && /continuityPenalty/.test(director), 'frame corrections must be planned chronologically and preserve a consistent obstacle-avoidance lane');
check(/for \(let index = previousKey \+ step; index <= key; index \+= step\)/.test(scene), 'camera correction samples must be planned chronologically for out-of-order render determinism');
check(/const exactSafety = directCameraPlacement\(cam, def, finalTargets, camSpec(?:,\s*undefined,\s*Boolean\(flow\?\.on && prevEnd && t <= 1e-9\))?\)/.test(scene), 'camera director must verify the interpolated lens at the exact rendered frame');
check(/interpolated-camera-safety-residual/.test(scene), 'camera director must fail closed when sampled interpolation is not safe');
check(!/directCameraPlacement\(out, def, first, camSpec\)/.test(scene) && !/cam = finalFrame\.cam/.test(scene), 'camera director must not apply a discontinuous per-frame hard reframe');
check(/new WeakMap<Shot3D, PreparedActors>/.test(scene), 'actor staging/performance preparation must be cached once per shot');

// Broadcast-ready dialogue mix is measured and ducked; QC fails closed if the loudness meter fails.
const mixer = read('tools/sfx/episode_audio.py');
const mixQc = read('tools/cloud/validate_mix.py');
check(/loudnorm=I=-16:TP=-1\.5/.test(mixer), 'audio master must target -16 LUFS with a true-peak ceiling');
check(/-12\.0 \* duck/.test(mixer) && /-13\.0 \* duck/.test(mixer) && /-8\.0 \* duck/.test(mixer), 'music, ambience and SFX must duck under narration');
check(/refusing to approve an unmeasured soundtrack/.test(mixQc), 'audio QC must fail closed if EBU-R128 cannot be measured');

// Post-render QC decodes every frame and emits black/freeze/scene-change signals.
const frameQc = read('tools/qc/full-frame-visual-qc.py');
check(/blackdetect/.test(frameQc) && /freezedetect/.test(frameQc) && /scdet/.test(frameQc), 'post-render QC must scan every decoded frame');
check(/decoded != expected/.test(frameQc), 'post-render QC must fail when decoded frame count is wrong');

console.log(`SCENE REPAIR REGRESSION — ${fail.length ? 'FAIL' : 'PASS'} | camera director | actor staging | acting variation | audio ducking | frame-by-frame media QC | overlays | grounding`);
if (fail.length) { for (const x of fail) console.error(`ERROR: ${x}`); process.exit(1); }
