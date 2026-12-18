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
