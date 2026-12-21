#!/usr/bin/env node
// Wide-shot camera framing must account for every visible cast member, even when target="hero".
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadTs } from './node-harness.mjs';

const { framePenalty } = await loadTs('src/episode/director.ts');
const camera = {
  pos: new THREE.Vector3(0, 1.5, 12),
  look: new THREE.Vector3(0, 1.2, 0),
  fov: 35,
  roll: 0,
};
const actor = (x) => ({
  anchors: {
    head: new THREE.Vector3(x, 1.7, 0),
    feet: new THREE.Vector3(x, 0.05, 0),
  },
});
const states = { hero: actor(0), supporting: actor(7.2) };
const heroOnlyPenalty = framePenalty(camera, { hero: states.hero }, { shot: 'wide', target: 'hero' });
const groupPenalty = framePenalty(camera, states, { shot: 'wide', target: 'hero' });
assert.ok(heroOnlyPenalty < 0.5, `hero should be safely framed, penalty was ${heroOnlyPenalty}`);
assert.ok(groupPenalty > heroOnlyPenalty + 1, `wide framing ignored the supporting actor (${groupPenalty})`);
const closePenalty = framePenalty(camera, states, { shot: 'close', target: 'hero' });
assert.ok(closePenalty < 0.5, 'close-up should continue to honour its explicit hero target');
console.log('GROUP FRAMING QC — PASS | wide shot protects all cast | close-up honours authored target');
