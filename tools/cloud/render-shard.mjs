// Render one deterministic, frame-contiguous 60fps range for a GitHub Actions matrix worker.
// Usage: node tools/cloud/render-shard.mjs <slug> <shard-index> <shard-count>
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { computeEngineFingerprint } from './engine-fingerprint.mjs';
import { buildShardManifest, sha256Buffer, sha256File } from './shard-manifest.mjs';

const TARGET_FPS = 60;
const WIDTH = 1920;
const HEIGHT = 1080;
const [slug, rawIndex, rawCount] = process.argv.slice(2);
const index = Number(rawIndex);
const count = Number(rawCount);

if (!slug || !Number.isInteger(index) || !Number.isInteger(count) || count < 1 || index < 0 || index >= count) {
  console.error('Usage: node tools/cloud/render-shard.mjs <slug> <shard-index> <shard-count>');
  process.exit(2);
}
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Slug must use lowercase letters, digits and single hyphens only.');

const root = process.cwd();
const dataDir = path.join(root, 'public', 'episodes', slug);
const episodePath = path.join(dataDir, 'episode.json');
const timingPath = path.join(dataDir, 'timing.json');
for (const file of [episodePath, timingPath]) {
  if (!fs.existsSync(file)) throw new Error(`Missing required production file: ${path.relative(root, file)}`);
}

const episode = JSON.parse(fs.readFileSync(episodePath, 'utf8'));
const timing = JSON.parse(fs.readFileSync(timingPath, 'utf8'));
const episodeFps = Number(episode.fps);
const timingFps = Number(timing.fps);
if (episodeFps !== TARGET_FPS || timingFps !== TARGET_FPS) {
  throw new Error(`Production is locked to ${TARGET_FPS} FPS. episode.json=${episodeFps}, timing.json=${timingFps}. Regenerate timing before rendering.`);
}
const totalSeconds = Number(timing.total);
if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) throw new Error('timing.json must contain a valid positive total duration.');
if (!Array.isArray(episode.shots) || episode.shots.length === 0) throw new Error('episode.json must contain a non-empty shots array.');
if (!Array.isArray(timing.shots) || timing.shots.length !== episode.shots.length) {
  throw new Error(`Shot count mismatch: episode.json has ${episode.shots.length}, timing.json has ${(timing.shots || []).length}.`);
}

const totalFrames = Math.ceil(totalSeconds * TARGET_FPS);
const startFrame = Math.floor(totalFrames * index / count);
const endFrameExclusive = Math.floor(totalFrames * (index + 1) / count);
const expectedFrames = endFrameExclusive - startFrame;
const endFrame = endFrameExclusive - 1;
if (expectedFrames < 1) throw new Error(`Shard ${index} has no frames. Reduce shard count.`);

const outDir = path.join(root, 'out', 'cloud-shards');
fs.mkdirSync(outDir, { recursive: true });
const output = path.join(outDir, `chunk-${index}.mp4`);
fs.rmSync(output, { force: true });

const props = JSON.stringify({ slug, hasMix: false });
const args = [
  'remotion', 'render', 'Episode', output,
  `--props=${props}`,
  `--frames=${startFrame}-${endFrame}`,
  '--codec=h264', '--crf=18', '--pixel-format=yuv420p',
  '--concurrency=2', '--log=error', '--gl=swangle', '--muted',
  ...(process.env.ODDCHASER_CHROME ? [`--browser-executable=${process.env.ODDCHASER_CHROME}`] : []),
];
console.log(`Rendering ${slug}: shard ${index + 1}/${count}, frames ${startFrame}-${endFrame} (${expectedFrames} frames at ${TARGET_FPS} FPS).`);
const result = spawnSync('npx', args, {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, ODDCHASER_CLOUD_RENDER: '1' },
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
if (!fs.existsSync(output) || fs.statSync(output).size < 1024) throw new Error(`Render completed without a valid MP4: ${output}`);

const probe = spawnSync('ffprobe', [
  '-v', 'error', '-select_streams', 'v:0', '-count_frames',
  '-show_entries', 'stream=codec_name,width,height,r_frame_rate,avg_frame_rate,nb_read_frames',
  '-of', 'json', output,
], { encoding: 'utf8' });
if (probe.error) throw probe.error;
if (probe.status !== 0) throw new Error(`ffprobe failed for rendered shard: ${probe.stderr}`);
const stream = JSON.parse(probe.stdout).streams?.[0];
if (!stream) throw new Error(`No video stream found in ${output}`);
const frames = Number(stream.nb_read_frames);
const rate = value => {
  const [n, d] = String(value || '').split('/').map(Number);
  return d ? n / d : NaN;
};
if (stream.codec_name !== 'h264') throw new Error(`Shard ${index} codec is ${stream.codec_name}; expected h264.`);
if (Number(stream.width) !== WIDTH || Number(stream.height) !== HEIGHT) {
  throw new Error(`Shard ${index} resolution is ${stream.width}x${stream.height}; expected ${WIDTH}x${HEIGHT}.`);
}
if (Math.abs(rate(stream.avg_frame_rate) - TARGET_FPS) > 1e-6 || Math.abs(rate(stream.r_frame_rate) - TARGET_FPS) > 1e-6) {
  throw new Error(`Shard ${index} frame rate is avg=${stream.avg_frame_rate}, nominal=${stream.r_frame_rate}; expected exactly ${TARGET_FPS}/1.`);
}
if (frames !== expectedFrames) throw new Error(`Shard ${index} contains ${frames} frames; expected exactly ${expectedFrames} (${startFrame}-${endFrame}).`);

const engineSha256 = process.env.ODDCHASER_ENGINE_SHA256 || computeEngineFingerprint(root, slug);
const episodeBytes = fs.readFileSync(episodePath);
const timingBytes = fs.readFileSync(timingPath);
const manifest = buildShardManifest({
  slug, totalFrames, index, count, width: WIDTH, height: HEIGHT, fps: TARGET_FPS,
  engineSha256,
  episodeSha256: sha256Buffer(episodeBytes),
  timingSha256: sha256Buffer(timingBytes),
  outputSha256: await sha256File(output),
});
const manifestPath = path.join(outDir, `chunk-${index}.meta.json`);
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`Shard verified: ${path.relative(root, output)} | ${WIDTH}x${HEIGHT} | ${TARGET_FPS} FPS | ${frames} frames | ${fs.statSync(output).size} bytes.`);
console.log(`Shard manifest: ${path.relative(root, manifestPath)} | engine ${engineSha256.slice(0, 12)} | output SHA256 ${manifest.outputSha256.slice(0, 12)}.`);
