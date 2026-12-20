import assert from 'node:assert/strict';
import { parseSrt, analyzeCueSilence } from './audio-srt-sync-core.mjs';

const sample = `1
00:00:00,000 --> 00:00:01,000
Hello there.

2
00:00:01,100 --> 00:00:02,000
How are you?`;
const cues = parseSrt(sample);
assert.equal(cues.length, 2);
assert.equal(cues[0].start, 0);
assert.equal(cues[1].end, 2);
assert.equal(cues[0].text, 'Hello there.');

const clean = analyzeCueSilence(cues, [], 2.1);
assert.equal(clean.status, 'PASS');
assert.equal(clean.silenceRatio, 0);

const risky = analyzeCueSilence(cues, [{ start: 0, end: 0.9 }], 2.1);
assert.equal(risky.status, 'PASS_WITH_WARNINGS');
assert.ok(risky.issues.some(issue => issue.code === 'MOSTLY_SILENT' && issue.severity === 'warning'));

const longSrt = [
  ...cues,
  { index: 3, start: 2.1, end: 3 },
  { index: 4, start: 3.1, end: 4 },
  { index: 5, start: 4.1, end: 5 },
];
const globalSilence = analyzeCueSilence(longSrt, [{ start: 0, end: 5 }], 5.1);
assert.equal(globalSilence.status, 'PASS_WITH_WARNINGS');
assert.ok(globalSilence.issues.some(issue => issue.code === 'GLOBAL_SILENCE_OVERLAP' && issue.severity === 'warning'));

const outside = analyzeCueSilence([{ index: 1, start: 1.8, end: 2.4 }], [], 2);
assert.equal(outside.status, 'FAIL');
assert.ok(outside.issues.some(issue => issue.code === 'CUE_OUTSIDE_AUDIO'));

const overlap = analyzeCueSilence([
  { index: 1, start: 0, end: 1 },
  { index: 2, start: 0.8, end: 1.4 },
], [], 2);
assert.equal(overlap.status, 'FAIL');
assert.ok(overlap.issues.some(issue => issue.code === 'CUE_ORDER'));

assert.deepEqual(parseSrt(`1
00:00:60,000 --> 00:01:01,000
Invalid seconds

2
00:00:02,000 --> 00:00:03,000
Valid cue`).map(cue => [cue.start, cue.end]), [[2, 3]]);

const merged = analyzeCueSilence(cues, [
  { start: 0, end: 0.7 },
  { start: 0.5, end: 1.0 },
], 2.1);
assert.equal(merged.silentOverlapSeconds, 1);
assert.equal(merged.silenceRatio, 0.526);

const invalidDuration = analyzeCueSilence(cues, [], NaN);
assert.equal(invalidDuration.status, 'FAIL');
console.log('Audio/SRT sync self-test: PASS');
