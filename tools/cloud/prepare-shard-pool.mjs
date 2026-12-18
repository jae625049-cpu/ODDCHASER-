#!/usr/bin/env node
// Merge a previous resumable shard pool with successful shards from the current workflow run.
// New current-run chunks replace old same-index chunks. Every accepted chunk must match the
// current engine/episode/timing fingerprint and its embedded file hash.
import fs from 'node:fs';
import path from 'node:path';
import { computeEngineFingerprint } from './engine-fingerprint.mjs';
import { buildShardManifest, sha256Buffer, sha256File, validateShardManifest } from './shard-manifest.mjs';

const [slug, rawCount = '12', reusedDirArg = '', currentDirArg = '', outputDirArg = 'out/cloud-shards'] = process.argv.slice(2);
if (!slug) throw new Error('Usage: prepare-shard-pool.mjs <episode-slug> [shard-count] [...]');
const count = Number(rawCount);
if (!Number.isInteger(count) || count < 1) throw new Error(`Invalid shard count: ${rawCount}`);
const root = process.cwd();
const resolve = p => p ? path.resolve(root, p) : '';
const reusedDir = resolve(reusedDirArg);
const currentDir = resolve(currentDirArg);
const outputDir = resolve(outputDirArg);
const dataDir = path.join(root, 'public', 'episodes', slug);
const episodeBytes = fs.readFileSync(path.join(dataDir, 'episode.json'));
const timingBytes = fs.readFileSync(path.join(dataDir, 'timing.json'));
const episode = JSON.parse(episodeBytes);
const timing = JSON.parse(timingBytes);
const totalFrames = Math.ceil(Number(timing.total) * Number(timing.fps));
const expectedEngine = process.env.ODDCHASER_ENGINE_SHA256 || computeEngineFingerprint(root, slug);
const base = {
  slug, totalFrames, count, width: 1920, height: 1080, fps: 60,
  engineSha256: expectedEngine,
  episodeSha256: sha256Buffer(episodeBytes),
  timingSha256: sha256Buffer(timingBytes),
};
fs.rmSync(outputDir, { recursive: true, force: true });
fs.mkdirSync(outputDir, { recursive: true });
const accepted = new Map();
const rejected = [];
const trySource = async (dir, sourceLabel, overwrite) => {
  if (!dir || !fs.existsSync(dir)) return;
  for (let index = 0; index < count; index++) {
    const video = path.join(dir, `chunk-${index}.mp4`);
    const sidecar = path.join(dir, `chunk-${index}.meta.json`);
    if (!fs.existsSync(video) && !fs.existsSync(sidecar)) continue;
    if (!fs.existsSync(video) || !fs.existsSync(sidecar)) {
      rejected.push({ index, source: sourceLabel, reason: 'video or metadata sidecar is missing' });
      continue;
    }
    try {
      const meta = JSON.parse(fs.readFileSync(sidecar, 'utf8'));
      const expected = buildShardManifest({ ...base, index, outputSha256: await sha256File(video) });
      const errors = validateShardManifest(meta, expected);
      if (errors.length) {
        rejected.push({ index, source: sourceLabel, reason: errors.join('; ') });
        continue;
      }
      if (!overwrite && accepted.has(index)) continue;
      fs.copyFileSync(video, path.join(outputDir, `chunk-${index}.mp4`));
      fs.copyFileSync(sidecar, path.join(outputDir, `chunk-${index}.meta.json`));
      accepted.set(index, sourceLabel);
    } catch (error) {
      rejected.push({ index, source: sourceLabel, reason: error?.message || String(error) });
    }
  }
};
// Reuse old validated content first; successful current-run shards always take precedence.
await trySource(reusedDir, 'reused', false);
await trySource(currentDir, 'current', true);
const missing = Array.from({ length: count }, (_, index) => index).filter(index => !accepted.has(index));
const report = {
  status: missing.length ? 'INCOMPLETE' : 'COMPLETE',
  slug,
  engineSha256: expectedEngine,
  accepted: [...accepted.entries()].map(([index, source]) => ({ index, source })),
  rejected,
  missing,
};
const reportPath = path.join(outputDir, 'shard-pool-report.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
