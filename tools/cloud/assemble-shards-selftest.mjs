#!/usr/bin/env node
// Tiny real-FFmpeg integration test for manifest-aware shard assembly. It renders three four-frame
// synthetic shards, assembles a 12-frame MP4, then proves stale metadata is rejected.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildShardManifest, sha256Buffer, sha256File } from './shard-manifest.mjs';
import { computeEngineFingerprint } from './engine-fingerprint.mjs';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'oddchaser-assemble-selftest-'));
const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, { cwd: options.cwd || temp, encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0 && !options.allowFailure) throw new Error(`${command} failed (${result.status}):\n${result.stderr}\n${result.stdout}`);
  return result;
};
try {
  const dirs = [
    'tools/cloud', 'public/episodes/qc-fixture', 'assets/qc-fixture', 'out/cloud-shards',
  ];
  for (const dir of dirs) fs.mkdirSync(path.join(temp, dir), { recursive: true });
  fs.writeFileSync(path.join(temp, 'package.json'), '{"type":"module"}\n');
  fs.writeFileSync(path.join(temp, 'public/episodes/qc-fixture/episode.json'), JSON.stringify({ fps: 60, shots: [] }));
  fs.writeFileSync(path.join(temp, 'public/episodes/qc-fixture/timing.json'), JSON.stringify({ fps: 60, total: 0.2, shots: [{ start: 0, dur: 0.2 }] }));
  for (const file of ['assemble-shards.mjs', 'engine-fingerprint.mjs', 'shard-manifest.mjs']) {
    fs.copyFileSync(path.join(packageRoot, 'tools/cloud', file), path.join(temp, 'tools/cloud', file));
  }
  run('ffmpeg', ['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','sine=frequency=440:sample_rate=48000:duration=0.2','-ac','2','-codec:a','libmp3lame','assets/qc-fixture/voiceover.mp3']);
  run('ffmpeg', ['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','sine=frequency=440:sample_rate=48000:duration=0.2','-ac','2','-c:a','flac','public/episodes/qc-fixture/mix.flac']);
  const colours = ['red','green','blue'];
  for (let index = 0; index < 3; index++) {
    run('ffmpeg', [
      '-hide_banner','-loglevel','error','-y','-f','lavfi','-i',`color=c=${colours[index]}:s=1920x1080:r=60`,
      '-frames:v','4','-an','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',
      `out/cloud-shards/chunk-${index}.mp4`,
    ]);
  }
  const episodeBytes = fs.readFileSync(path.join(temp, 'public/episodes/qc-fixture/episode.json'));
  const timingBytes = fs.readFileSync(path.join(temp, 'public/episodes/qc-fixture/timing.json'));
  const engineSha256 = computeEngineFingerprint(temp, 'qc-fixture');
  for (let index = 0; index < 3; index++) {
    const manifest = buildShardManifest({
      slug:'qc-fixture', totalFrames:12, index, count:3, width:1920, height:1080, fps:60,
      engineSha256, episodeSha256:sha256Buffer(episodeBytes), timingSha256:sha256Buffer(timingBytes),
      outputSha256:await sha256File(path.join(temp, `out/cloud-shards/chunk-${index}.mp4`)),
    });
    fs.writeFileSync(path.join(temp, `out/cloud-shards/chunk-${index}.meta.json`), JSON.stringify(manifest, null, 2));
  }
  const assembled = run(process.execPath, ['tools/cloud/assemble-shards.mjs','qc-fixture','3','assets/qc-fixture/voiceover.mp3','public/episodes/qc-fixture/mix.flac']);
  const finalPath = path.join(temp, 'final/qc-fixture.mp4');
  assert.ok(fs.existsSync(finalPath), 'assembler must create a final MP4');
  const probe = run('ffprobe', ['-v','error','-show_streams','-count_frames','-of','json',finalPath]);
  const streams = JSON.parse(probe.stdout).streams;
  const video = streams.find(stream => stream.codec_type === 'video');
  const audio = streams.find(stream => stream.codec_type === 'audio');
  assert.equal(Number(video.width), 1920);
  assert.equal(Number(video.height), 1080);
  assert.equal(video.avg_frame_rate, '60/1');
  assert.equal(Number(video.nb_read_frames), 12);
  assert.equal(audio.codec_name, 'aac');
  assert.equal(Number(audio.sample_rate), 48000);
  assert.equal(Number(audio.channels), 2);

  const manifestPath = path.join(temp, 'out/cloud-shards/chunk-1.meta.json');
  const stale = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  stale.engineSha256 = 'f'.repeat(64);
  fs.writeFileSync(manifestPath, JSON.stringify(stale));
  const rejected = run(process.execPath, ['tools/cloud/assemble-shards.mjs','qc-fixture','3','assets/qc-fixture/voiceover.mp3','public/episodes/qc-fixture/mix.flac'], { allowFailure:true });
  assert.notEqual(rejected.status, 0, 'assembler must reject stale source fingerprints');
  assert.match(rejected.stderr, /manifest validation failed/i);
  console.log('ASSEMBLE SHARDS SELFTEST PASS | real FFmpeg concat/mux | 1080p60 12-frame output | AAC 48 kHz stereo | stale fingerprint rejected');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
