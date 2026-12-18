#!/usr/bin/env node
import assert from 'node:assert/strict';
import { shardRange, buildShardManifest, validateShardManifest } from './shard-manifest.mjs';
const total = 23816, count = 12;
const ranges = Array.from({ length: count }, (_, index) => shardRange(total, index, count));
assert.equal(ranges[0].startFrame, 0);
assert.equal(ranges.at(-1).endFrame, total - 1);
assert.equal(ranges.reduce((sum, range) => sum + range.expectedFrames, 0), total);
for (let i = 1; i < ranges.length; i++) assert.equal(ranges[i].startFrame, ranges[i - 1].endFrame + 1);
const base = { slug:'qc-fixture', totalFrames:total, count, width:1920, height:1080, fps:60, engineSha256:'a'.repeat(64), episodeSha256:'b'.repeat(64), timingSha256:'c'.repeat(64) };
const manifest = buildShardManifest({ ...base, index:3, outputSha256:'d'.repeat(64) });
assert.deepEqual(validateShardManifest(manifest, buildShardManifest({ ...base, index:3, outputSha256:'d'.repeat(64) })), []);
assert.ok(validateShardManifest(manifest, buildShardManifest({ ...base, engineSha256:'e'.repeat(64), index:3, outputSha256:'d'.repeat(64) })).some(x => x.startsWith('engineSha256:')));
assert.ok(validateShardManifest({ ...manifest, expectedFrames: manifest.expectedFrames - 1 }, manifest).some(x => x.startsWith('expectedFrames:')));
assert.ok(validateShardManifest({ ...manifest, outputSha256:'f'.repeat(64) }, manifest).some(x => x.startsWith('outputSha256:')));
console.log('SHARD MANIFEST SELFTEST PASS | 12 contiguous shards | fingerprint mismatch rejected | wrong frame range rejected | file hash mismatch rejected');
