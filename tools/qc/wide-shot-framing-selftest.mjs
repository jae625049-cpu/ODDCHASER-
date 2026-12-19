#!/usr/bin/env node
// Regression: a wide/full-body camera must keep both the hero's head and feet inside the safe frame.
// This test runs in the same Chromium-free Node gate as the other deterministic camera checks.
// Keep the head/feet bounds strict: clipping either endpoint is a production blocker.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTs, ROOT } from './node-harness.mjs';

const require = createRequire(path.join(ROOT, 'package.json'));
const THREE = require('three');
const { directCameraPlacement } = await loadTs('src/episode/director.ts');
const { project } = await loadTs('src/engine/cam');
const { solveCamera } = await loadTs('src/episode/camsolve.ts');

const actor = {
  anchors: {
    head: new THREE.Vector3(0, 2.0, 0),
    feet: new THREE.Vector3(0, 0.0, 0),
  },
};
const base = {
  pos: new THREE.Vector3(0, 2.0, 1.5),
  look: new THREE.Vector3(0, 1.0, 0),
  fov: 36,
  roll: 0,
};
const set = { cameraBlockers: [], furniture: {} };
const result = directCameraPlacement(base, set, { hero: actor }, { shot: 'wide', target: 'hero' });
const head = project(actor.anchors.head, result.cam, 1920, 1080);
const feet = project(actor.anchors.feet, result.cam, 1920, 1080);
const safe = p => p.visible && p.x >= 92 && p.x <= 1828 && p.y >= 78 && p.y <= 1002;

if (!safe(head) || !safe(feet)) {
  throw new Error(`wide-shot framing regression: head=${JSON.stringify(head)} feet=${JSON.stringify(feet)} adjusted=${result.adjusted} blocker=${result.blocker || 'none'} unresolved=${result.unresolved || 'none'}`);
}
if (!result.adjusted) throw new Error('fixture should require an automatic wide-shot reframe');
console.log('WIDE-SHOT AUTO-FRAMING SELFTEST: PASS | head and feet inside safe frame | deterministic reframe');

 
// Regression: authored two-shots must keep every named actor's head on screen.
// Use the live city marks (center and shop) that caused the production audit to fail.
const makeActor = (x, y, z, rot = 0) => ({
  rot,
  anchors: {
    head: new THREE.Vector3(x, y + 1.92, z),
    chest: new THREE.Vector3(x, y + 1.28, z),
    hips: new THREE.Vector3(x, y + 0.88, z),
    feet: new THREE.Vector3(x, y + 0.08, z),
    handL: new THREE.Vector3(x - 0.32, y + 1.25, z),
    handR: new THREE.Vector3(x + 0.32, y + 1.25, z),
  },
});
for (const secondary of ['dad', 'rival']) {
  const actors = {
    hero: makeActor(0, 0.15, -8),
    [secondary]: makeActor(-2, 0.15, -9.6, 180),
  };
  const spec = { shot: 'medium', target: ['hero', secondary], move: 'static', angle: 22, height: 6, amount: 0.55 };
  const authored = solveCamera(spec, 0, 2.5, actors, [0, 0, 0], { hero: 0, [secondary]: 180 }, `two-shot-${secondary}`);
  const reframed = directCameraPlacement(authored, set, actors, spec);
  const heroHead = project(actors.hero.anchors.head, reframed.cam, 1920, 1080);
  const otherHead = project(actors[secondary].anchors.head, reframed.cam, 1920, 1080);
  if (!safe(heroHead) || !safe(otherHead) || reframed.unresolved) {
    throw new Error(`two-shot framing regression (${secondary}): hero=${JSON.stringify(heroHead)} other=${JSON.stringify(otherHead)} adjusted=${reframed.adjusted} unresolved=${reframed.unresolved || 'none'}`);
  }
}
console.log('MULTI-ACTOR CAMERA SELFTEST: PASS | both heads remain inside safe frame for dad/rival two-shots');

