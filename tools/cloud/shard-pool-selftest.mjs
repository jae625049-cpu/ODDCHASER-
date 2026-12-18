#!/usr/bin/env node
// End-to-end test of shard-pool merge, stale-engine rejection and current-run precedence.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { computeEngineFingerprint } from './engine-fingerprint.mjs';
import { buildShardManifest, sha256Buffer } from './shard-manifest.mjs';

const root = process.cwd();
const slug = 'qc-fixture';
const dataDir = path.join(root, 'public', 'episodes', slug);
fs.mkdirSync(dataDir, { recursive: true });
fs.copyFileSync(path.join(root, 'tests/fixtures/engine-validation/episode.json'), path.join(dataDir, 'episode.json'));
fs.copyFileSync(path.join(root, 'tests/fixtures/engine-validation/timing.json'), path.join(dataDir, 'timing.json'));
const episodeBytes = fs.readFileSync(path.join(dataDir, 'episode.json'));
const timingBytes = fs.readFileSync(path.join(dataDir, 'timing.json'));
const episode = JSON.parse(episodeBytes);
const timing = JSON.parse(timingBytes);
const totalFrames = Math.ceil(Number(timing.total) * Number(timing.fps));
const engineSha256 = computeEngineFingerprint(root, slug);
const base = {
  slug, totalFrames, count: 12, width: 1920, height: 1080, fps: 60,
  engineSha256, episodeSha256: sha256Buffer(episodeBytes), timingSha256: sha256Buffer(timingBytes),
};
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'oddchaser-shard-pool-'));
const reused = path.join(temp, 'reused');
const current = path.join(temp, 'current');
const output = path.join(root, 'out', `.shard-pool-selftest-${process.pid}`);
fs.mkdirSync(reused, { recursive: true });
fs.mkdirSync(current, { recursive: true });
const writeShard = (dir, index, bytes, engine = engineSha256) => {
  const video = path.join(dir, `chunk-${index}.mp4`);
  fs.writeFileSync(video, bytes);
  const meta = buildShardManifest({ ...base, index, engineSha256: engine, outputSha256: sha256Buffer(bytes) });
  fs.writeFileSync(path.join(dir, `chunk-${index}.meta.json`), JSON.stringify(meta, null, 2));
};
try {
  for (let i = 0; i < 12; i++) writeShard(reused, i, Buffer.from(`previous-shard-${i}`), i === 8 ? 'f'.repeat(64) : engineSha256);
  writeShard(current, 4, Buffer.from('current-shard-4'));
  writeShard(current, 8, Buffer.from('current-shard-8'));
  const run = spawnSync(process.execPath, [
    'tools/cloud/prepare-shard-pool.mjs', slug, '12',
    path.relative(root, reused), path.relative(root, current), path.relative(root, output),
  ], { cwd: root, encoding: 'utf8', env: { ...process.env, ODDCHASER_ENGINE_SHA256: engineSha256 } });
  assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
  const report = JSON.parse(fs.readFileSync(path.join(output, 'shard-pool-report.json'), 'utf8'));
  assert.equal(report.status, 'COMPLETE');
  assert.deepEqual(report.missing, []);
  assert.ok(report.rejected.some(x => x.index === 8 && /engineSha256/.test(x.reason)), 'stale engine artifact must be rejected');
  assert.equal(fs.readFileSync(path.join(output, 'chunk-4.mp4'), 'utf8'), 'current-shard-4', 'current run must override reused same-index shard');
  assert.equal(fs.readFileSync(path.join(output, 'chunk-8.mp4'), 'utf8'), 'current-shard-8', 'current run must replace stale engine shard');

  fs.rmSync(current, { recursive: true, force: true });
  const incompleteOut = `${output}-incomplete`;
  const incomplete = spawnSync(process.execPath, [
    'tools/cloud/prepare-shard-pool.mjs', slug, '12',
    path.relative(root, reused), '', path.relative(root, incompleteOut),
  ], { cwd: root, encoding: 'utf8', env: { ...process.env, ODDCHASER_ENGINE_SHA256: engineSha256 } });
  assert.equal(incomplete.status, 0, `${incomplete.stdout}\n${incomplete.stderr}`);
  const incompleteReport = JSON.parse(fs.readFileSync(path.join(incompleteOut, 'shard-pool-report.json'), 'utf8'));
  assert.equal(incompleteReport.status, 'INCOMPLETE');
  assert.deepEqual(incompleteReport.missing, [8]);
  console.log('SHARD POOL SELFTEST PASS | current shards override old | stale-engine shards rejected | missing shards reported without rerendering successes');
  fs.rmSync(incompleteOut, { recursive: true, force: true });
} finally {
  fs.rmSync(output, { recursive: true, force: true });
  fs.rmSync(`${output}-incomplete`, { recursive: true, force: true });
  fs.rmSync(temp, { recursive: true, force: true });
  fs.rmSync(dataDir, { recursive: true, force: true });
  try { fs.rmdirSync(path.dirname(dataDir)); fs.rmdirSync(path.dirname(path.dirname(dataDir))); } catch {}
}
