// Dependency-light invariant checks for the universal 1080p60 render pipeline.
// Usage: node tools/cloud/pipeline-selftest.mjs <slug> [shard-count] [voiceover-path] [subtitle-path]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const TARGET_FPS = 60;
const WIDTH = 1920;
const HEIGHT = 1080;
const [slug, rawShards = '12', voiceoverArg, subtitlesArg] = process.argv.slice(2);
if (!slug) throw new Error('Usage: pipeline-selftest.mjs <episode-slug> [shards] [voiceover-path] [subtitle-path]');
const voiceover = voiceoverArg || `assets/${slug}/voiceover.mp3`;
const subtitles = subtitlesArg || `assets/${slug}/subtitles.srt`;
const shardCount = Number(rawShards);
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !Number.isInteger(shardCount) || shardCount < 1) {
  console.error('Usage: node tools/cloud/pipeline-selftest.mjs <slug> [shard-count]');
  process.exit(2);
}
const root = process.cwd();
const readJson = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const episode = readJson(`public/episodes/${slug}/episode.json`);
const timing = readJson(`public/episodes/${slug}/timing.json`);
if (Number(episode.fps) !== TARGET_FPS || Number(timing.fps) !== TARGET_FPS) {
  throw new Error(`FPS invariant failed: episode=${episode.fps}, timing=${timing.fps}, required=${TARGET_FPS}.`);
}
if (!Array.isArray(episode.shots) || episode.shots.length < 1 || timing.shots?.length !== episode.shots.length) {
  throw new Error(`Episode/timing shot count mismatch or empty shot plan: ${episode.shots?.length}/${timing.shots?.length}.`);
}
const total = Number(timing.total);
if (!Number.isFinite(total) || total <= 0) throw new Error('Invalid timeline duration.');
let previousEnd = 0;
for (let i = 0; i < timing.shots.length; i++) {
  const shot = timing.shots[i];
  const start = Number(shot.start), duration = Number(shot.dur);
  if (!Number.isFinite(start) || !Number.isFinite(duration) || start < 0 || duration <= 0) throw new Error(`Invalid shot timing at index ${i}.`);
  if (i === 0 && Math.abs(start) > 1e-6) throw new Error('The opening shot must start at time zero.');
  if (i && Math.abs(start - previousEnd) > 0.005) throw new Error(`Timeline gap/overlap at shot ${i}: ${start - previousEnd}s.`);
  if (Math.abs(start * TARGET_FPS - Math.round(start * TARGET_FPS)) > 0.01) throw new Error(`Shot ${i} start is not aligned to a 60fps frame.`);
  previousEnd = start + duration;
}
if (Math.abs(previousEnd - total) > 1 / TARGET_FPS) throw new Error(`Timeline end ${previousEnd} does not reach audio duration ${total}.`);

const insideRepo = raw => { const resolved = path.resolve(root, raw); if (!resolved.startsWith(root + path.sep)) throw new Error(`Asset path escapes repository: ${raw}`); return resolved; };
const voiceoverPath = insideRepo(voiceover);
const subtitlePath = insideRepo(subtitles);
for (const file of [voiceoverPath, subtitlePath]) if (!fs.existsSync(file)) throw new Error(`Missing production asset: ${path.relative(root, file)}`);
const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', voiceover], { encoding: 'utf8' });
if (probe.error) throw probe.error;
if (probe.status !== 0) throw new Error(`ffprobe failed: ${probe.stderr}`);
const audioDuration = Number(probe.stdout.trim());
if (!Number.isFinite(audioDuration) || Math.abs(audioDuration - total) > 0.01) throw new Error(`Audio/timeline mismatch: ${audioDuration}s versus ${total}s.`);

const totalFrames = Math.ceil(total * TARGET_FPS);
const ranges = [];
for (let i = 0; i < shardCount; i++) {
  const start = Math.floor(totalFrames * i / shardCount);
  const endExclusive = Math.floor(totalFrames * (i + 1) / shardCount);
  ranges.push({ index: i, start, end: endExclusive - 1, frames: endExclusive - start });
}
if (ranges[0].start !== 0 || ranges.at(-1).end !== totalFrames - 1 || ranges.reduce((sum, range) => sum + range.frames, 0) !== totalFrames) {
  throw new Error('Shard frame plan does not cover every output frame exactly once.');
}
for (let i = 1; i < ranges.length; i++) if (ranges[i].start !== ranges[i - 1].end + 1) throw new Error(`Shard boundary gap/overlap at index ${i}.`);

const rootSource = fs.readFileSync(path.join(root, 'src', 'Root.tsx'), 'utf8');
const remotionConfig = fs.readFileSync(path.join(root, 'remotion.config.ts'), 'utf8');
const renderTool = fs.readFileSync(path.join(root, 'tools', 'cloud', 'render-shard.mjs'), 'utf8');
const episodeLocations = fs.readFileSync(path.join(root, 'src', 'sets', 'episodeLocations.tsx'), 'utf8');
if (!rootSource.includes(`<Composition id="Episode" component={Episode} width={${WIDTH}} height={${HEIGHT}} fps={${TARGET_FPS}}`)) {
  throw new Error('Root.tsx Episode composition must be horizontal 1920x1080 at exactly 60 FPS.');
}
if (!remotionConfig.includes("setChromiumOpenGlRenderer('swangle')") || !renderTool.includes("'--gl=swangle'")) {
  throw new Error('Cloud rendering must use the swangle software WebGL backend.');
}
if (!episodeLocations.includes('max: [x, h, 40]') || !episodeLocations.includes('max: [4.4, 3.35, 40]')) {
  throw new Error('Open-front Episode 001 interiors must allow camera placement outside the +z opening.');
}

console.log(JSON.stringify({
  status: 'PASS', slug, width: WIDTH, height: HEIGHT, fps: TARGET_FPS,
  shots: episode.shots.length, words: episode.shots.reduce((n, shot) => n + ((shot.vo || '').normalize('NFKC').match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)?/gu) || []).length, 0),
  audioSeconds: audioDuration, totalFrames, shardCount, shardFrames: ranges.map(range => range.frames),
}, null, 2));
