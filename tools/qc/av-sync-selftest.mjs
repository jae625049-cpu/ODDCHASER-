import assert from 'node:assert/strict';
import { loadTs } from './node-harness.mjs';

const scene = await loadTs('src/episode/scene.ts');
const windows = scene.talkIntervalsFromWords([
  ['hello', 0.10], ['there', 0.25], ['everyone', 0.42],
  ['again', 1.20], ['now', 1.36],
], 2.0);
assert.equal(windows.length, 2, 'long inter-word silence must split speech windows');
assert.ok(Math.abs(windows[0][0] - 0.075) < 0.001);
assert.ok(windows[0][1] < 0.7, 'speech window must not cover the silent gap');
assert.ok(windows[1][0] > 1.1);
assert.deepEqual(scene.talkIntervalsFromWords(undefined, 2), []);
assert.deepEqual(scene.talkIntervalsFromWords([['late', 8]], 2), []);
console.log('AUDIO-VISUAL SYNC SELFTEST: PASS | aligned speech windows | pauses preserved | invalid timing ignored');
