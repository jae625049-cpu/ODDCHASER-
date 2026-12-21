#!/usr/bin/env node
// Hand-held prop attachment and hand-off regression checks (pure Node; no renderer).
import assert from 'node:assert/strict';
import { loadTs } from './node-harness.mjs';

const { resolveHandAttachment } = await loadTs('src/engine/world/prop-attachment.ts');
const actors = {
  alice: {
    rot: 0,
    anchors: { handL: { x: -0.3, y: 1, z: 0.2 }, handR: { x: 0.3, y: 1, z: 0.2 } },
  },
  bob: {
    rot: 90,
    anchors: { handL: { x: 2, y: 1.1, z: 3 }, handR: { x: 2.3, y: 1.1, z: 3 } },
  },
};
const timeline = [
  { t: 0, id: 'alice', hand: 'R', offset: [0.1, 0.02, 0.2] },
  { t: 2.5, id: 'bob', hand: 'L', offset: [1, 0, 0] },
];

assert.equal(resolveHandAttachment(timeline, -0.1, actors), undefined, 'prop attached before its first authored hand-off');
const first = resolveHandAttachment(timeline, 1.25, actors);
assert.deepEqual(first, { actorId: 'alice', hand: 'R', pos: [0.4, 1.02, 0.4], rot: 0 }, 'first holder or local offset was resolved incorrectly');
const handed = resolveHandAttachment(timeline, 3, actors);
assert.equal(handed.actorId, 'bob', 'holder did not switch at the authored hand-off time');
assert.equal(handed.hand, 'L', 'left-hand transfer was not respected');
assert.ok(Math.abs(handed.pos[0] - 2) < 1e-9 && Math.abs(handed.pos[2] - 2) < 1e-9, 'local offset was not rotated into the second actor frame');
assert.equal(resolveHandAttachment(timeline, 3, { alice: actors.alice }), undefined, 'missing holder should not cause a prop to teleport');
assert.equal(resolveHandAttachment([], 1, actors), undefined, 'empty attachment timeline should be safe');
console.log('PROP ATTACHMENT QC — PASS | local hand anchors | deterministic timed transfer | yaw-aware offsets | safe missing-holder fallback');
