// Join frame-contiguous 60fps shards, mux the full generated soundtrack, then verify the final MP4.
// Usage: node tools/cloud/assemble-shards.mjs <slug> <shard-count> <voiceover-path> [mix-path]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { computeEngineFingerprint } from './engine-fingerprint.mjs';
import { buildShardManifest, sha256Buffer, sha256File, validateShardManifest } from './shard-manifest.mjs';

const TARGET_FPS = 60;
const WIDTH = 1920;
const HEIGHT = 1080;
const [slug, rawCount, voiceoverPath, mixPath] = process.argv.slice(2);
const count = Number(rawCount);
if (!slug || !Number.isInteger(count) || count < 1 || !voiceoverPath) {
  console.error('Usage: node tools/cloud/assemble-shards.mjs <slug> <shard-count> <voiceover-path> [mix-path]');
  process.exit(2);
}
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Slug must use lowercase letters, digits and single hyphens only.');

const root = process.cwd();
const insideRepo = raw => {
  const normalized = path.normalize(raw);
  if (path.isAbsolute(raw) || normalized === '..' || normalized.startsWith(`..${path.sep}`)) {
    throw new Error(`Path must be repository-relative and stay inside the checkout: ${raw}`);
  }
  const resolved = path.resolve(root, normalized);
  if (!resolved.startsWith(root + path.sep)) throw new Error(`Path escapes the checkout: ${raw}`);
  return resolved;
};
if (!/\.mp3$/i.test(voiceoverPath)) throw new Error('voiceover-path must be a repository-relative .mp3 path.');
const voiceover = insideRepo(voiceoverPath);
const audioSource = mixPath ? insideRepo(mixPath) : voiceover;
const dataDir = path.join(root, 'public', 'episodes', slug);
const episode = JSON.parse(fs.readFileSync(path.join(dataDir, 'episode.json'), 'utf8'));
const timing = JSON.parse(fs.readFileSync(path.join(dataDir, 'timing.json'), 'utf8'));
const fps = Number(timing.fps);
const episodeFps = Number(episode.fps);
const totalSeconds = Number(timing.total);
if (fps !== TARGET_FPS || episodeFps !== TARGET_FPS) {
  throw new Error(`Production is locked to ${TARGET_FPS} FPS. episode.json=${episodeFps}, timing.json=${fps}.`);
}
if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) throw new Error('timing.json has an invalid total duration.');
if (!fs.existsSync(voiceover)) throw new Error(`Voiceover file not found: ${voiceoverPath}`);
if (!fs.existsSync(audioSource)) throw new Error(`Final audio source not found: ${mixPath || voiceoverPath}`);
const totalFrames = Math.ceil(totalSeconds * TARGET_FPS);
const engineSha256 = process.env.ODDCHASER_ENGINE_SHA256 || computeEngineFingerprint(root, slug);
const episodeBytes = fs.readFileSync(path.join(dataDir, 'episode.json'));
const timingBytes = fs.readFileSync(path.join(dataDir, 'timing.json'));
const episodeSha256 = sha256Buffer(episodeBytes);
const timingSha256 = sha256Buffer(timingBytes);

const shardsDir = path.join(root, 'out', 'cloud-shards');
fs.mkdirSync(shardsDir, { recursive: true });
const shardPoolReportPath = path.join(shardsDir, 'shard-pool-report.json');
if (fs.existsSync(shardPoolReportPath)) {
  const poolReport = JSON.parse(fs.readFileSync(shardPoolReportPath, 'utf8'));
  if (poolReport.status !== 'COMPLETE' || (poolReport.missing || []).length) {
    const missing = (poolReport.missing || []).join(', ') || 'unknown';
    const rejected = (poolReport.rejected || []).map(item => `shard ${item.index}: ${item.reason}`).join(' | ');
    throw new Error(`Shard pool is incomplete. Missing shard indexes: ${missing}. ${rejected ? `Rejected artifacts: ${rejected}. ` : ''}Render only the missing shards and reuse this run's shard-pool artifact.`);
  }
}
const chunkPaths = [];
const shardPlan = [];
for (let i = 0; i < count; i++) {
  const start = Math.floor(totalFrames * i / count);
  const endExclusive = Math.floor(totalFrames * (i + 1) / count);
  const frames = endExclusive - start;
  const file = path.join(shardsDir, `chunk-${i}.mp4`);
  const manifestPath = path.join(shardsDir, `chunk-${i}.meta.json`);
  if (!fs.existsSync(file)) throw new Error(`Missing shard ${i}: ${path.relative(root, file)}. Re-render this shard and reuse the previous shard-pool artifact.`);
  if (!fs.existsSync(manifestPath)) throw new Error(`Missing shard ${i} manifest: ${path.relative(root, manifestPath)}. This artifact cannot be safely reused because its engine/source fingerprint is unknown; render it again.`);
  if (frames < 1) throw new Error(`Shard ${i} has an empty expected range.`);
  const actualManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const expectedManifest = buildShardManifest({
    slug, totalFrames, index: i, count, width: WIDTH, height: HEIGHT, fps: TARGET_FPS,
    engineSha256, episodeSha256, timingSha256,
    outputSha256: await sha256File(file),
  });
  const manifestErrors = validateShardManifest(actualManifest, expectedManifest);
  if (manifestErrors.length) throw new Error(`Shard ${i} manifest validation failed:\n- ${manifestErrors.join('\n- ')}\nThis shard was rendered from different source files or is corrupted; re-render only this shard.`);
  chunkPaths.push(file);
  shardPlan.push({ index: i, startFrame: start, endFrame: endExclusive - 1, frames });
}
const plannedFrames = shardPlan.reduce((sum, shard) => sum + shard.frames, 0);
if (plannedFrames !== totalFrames || shardPlan[0].startFrame !== 0 || shardPlan.at(-1).endFrame !== totalFrames - 1) {
  throw new Error(`Shard plan is not a complete contiguous partition: planned=${plannedFrames}, expected=${totalFrames}.`);
}
for (let i = 1; i < shardPlan.length; i++) {
  if (shardPlan[i].startFrame !== shardPlan[i - 1].endFrame + 1) {
    throw new Error(`Frame gap/overlap between shards ${i - 1} and ${i}.`);
  }
}

const run = (command, args) => {
  console.log('>', command, args.join(' '));
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} exited with status ${result.status}.`);
};
const probeJson = file => {
  const result = spawnSync('ffprobe', [
    '-v', 'error', '-show_streams', '-show_format', '-count_frames', '-of', 'json', file,
  ], { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`ffprobe failed for ${file}: ${result.stderr}`);
  return JSON.parse(result.stdout);
};
const getVideo = file => {
  const info = probeJson(file);
  const video = (info.streams || []).find(stream => stream.codec_type === 'video');
  if (!video) throw new Error(`No video stream found: ${file}`);
  const fpsOf = value => {
    const [n, d] = String(value || '').split('/').map(Number);
    return d ? n / d : NaN;
  };
  return {
    codec: video.codec_name,
    width: Number(video.width),
    height: Number(video.height),
    avgFps: fpsOf(video.avg_frame_rate),
    nominalFps: fpsOf(video.r_frame_rate),
    frames: Number(video.nb_read_frames ?? video.nb_frames),
    streamDuration: Number(video.duration),
    formatDuration: Number(info.format?.duration),
    streams: info.streams,
  };
};
const assertVideo = (file, expectedFrames, label) => {
  const v = getVideo(file);
  if (v.codec !== 'h264') throw new Error(`${label}: codec=${v.codec}; expected h264.`);
  if (v.width !== WIDTH || v.height !== HEIGHT) throw new Error(`${label}: ${v.width}x${v.height}; expected ${WIDTH}x${HEIGHT}.`);
  if (Math.abs(v.avgFps - TARGET_FPS) > 1e-6 || Math.abs(v.nominalFps - TARGET_FPS) > 1e-6) {
    throw new Error(`${label}: FPS avg=${v.avgFps}, nominal=${v.nominalFps}; expected exactly ${TARGET_FPS}.`);
  }
  if (v.frames !== expectedFrames) throw new Error(`${label}: frame count=${v.frames}; expected exactly ${expectedFrames}.`);
  return v;
};
const probeDuration = file => {
  const info = probeJson(file);
  const duration = Number(info.format?.duration);
  if (!Number.isFinite(duration) || duration <= 0) throw new Error(`Could not read a valid duration: ${file}`);
  return duration;
};
const requireStereo48kMix = file => {
  const info = probeJson(file);
  const audio = (info.streams || []).find(stream => stream.codec_type === 'audio');
  if (!audio) throw new Error(`No audio stream found in generated mix: ${file}`);
  if (Number(audio.sample_rate) !== 48000 || Number(audio.channels) !== 2) {
    throw new Error(`Generated mix must be 48 kHz stereo; received ${audio.sample_rate} Hz / ${audio.channels} channels.`);
  }
  return { sampleRate: Number(audio.sample_rate), channels: Number(audio.channels), codec: audio.codec_name };
};

// Each shard is checked before concat, preventing missing, truncated, wrong-FPS or stale artifacts.
for (const plan of shardPlan) assertVideo(chunkPaths[plan.index], plan.frames, `Shard ${plan.index}`);

const listPath = path.join(shardsDir, 'concat.txt');
fs.writeFileSync(listPath, chunkPaths.map(file => `file '${file.replace(/'/g, "'\\''")}'`).join('\n') + '\n');
const silent = path.join(shardsDir, 'video-silent.mp4');
fs.rmSync(silent, { force: true });
run('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listPath,
  '-c', 'copy', '-an', '-movflags', '+faststart', silent,
]);
const joinedVideo = assertVideo(silent, totalFrames, 'Joined video');

const voiceDuration = probeDuration(voiceover);
const audioDuration = probeDuration(audioSource);
const mixAudioInfo = mixPath ? requireStereo48kMix(audioSource) : null;
if (Math.abs(voiceDuration - totalSeconds) > 0.35) {
  throw new Error(`Voiceover duration ${voiceDuration.toFixed(3)}s differs from timing.total ${totalSeconds.toFixed(3)}s.`);
}
if (Math.abs(audioDuration - totalSeconds) > 0.35) {
  throw new Error(`Final audio duration ${audioDuration.toFixed(3)}s differs from timing.total ${totalSeconds.toFixed(3)}s.`);
}
if (Math.abs(audioDuration - voiceDuration) > 0.1) {
  throw new Error(`Generated mix duration ${audioDuration.toFixed(3)}s differs from original voiceover ${voiceDuration.toFixed(3)}s by more than 0.1s.`);
}

const finalDir = path.join(root, 'final');
fs.mkdirSync(finalDir, { recursive: true });
const finalPath = path.join(finalDir, `${slug}.mp4`);
fs.rmSync(finalPath, { force: true });
// Do not use -shortest: the MP4 must retain every verified video frame even if audio ends a few ms earlier.
run('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-y', '-i', silent, '-i', audioSource,
  '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
  '-c:a', 'aac', '-b:a', '320k', '-ar', '48000',
  '-movflags', '+faststart', finalPath,
]);
const finalVideo = assertVideo(finalPath, totalFrames, 'Final MP4 video stream');
const finalAudio = (finalVideo.streams || []).find(stream => stream.codec_type === 'audio');
if (!finalAudio) throw new Error('Final MP4 is missing its AAC audio stream.');
if (finalAudio.codec_name !== 'aac' || Number(finalAudio.sample_rate) !== 48000 || Number(finalAudio.channels) !== 2) {
  throw new Error(`Final audio must be AAC 48 kHz stereo; got ${finalAudio.codec_name}, ${finalAudio.sample_rate} Hz, ${finalAudio.channels} channels.`);
}
const finalDuration = probeDuration(finalPath);
if (Math.abs(finalDuration - totalFrames / TARGET_FPS) > 0.08) {
  throw new Error(`Final MP4 duration ${finalDuration.toFixed(4)}s differs from ${totalFrames}/${TARGET_FPS}=${(totalFrames / TARGET_FPS).toFixed(4)}s.`);
}

const meta = {
  status: 'VERIFIED',
  slug,
  width: WIDTH,
  height: HEIGHT,
  fps: TARGET_FPS,
  frames: totalFrames,
  videoDurationSeconds: Number((totalFrames / TARGET_FPS).toFixed(6)),
  timingDurationSeconds: totalSeconds,
  voiceoverDurationSeconds: voiceDuration,
  audioMixDurationSeconds: audioDuration,
  finalContainerDurationSeconds: finalDuration,
  shards: count,
  engineSha256,
  episodeSha256,
  timingSha256,
  shardFrameCounts: shardPlan.map(shard => shard.frames),
  videoCodec: finalVideo.codec,
  audioCodec: finalAudio.codec_name,
  audioSampleRateHz: Number(finalAudio.sample_rate),
  audioChannels: Number(finalAudio.channels),
  mixAudioInfo,
  voiceover: path.relative(root, voiceover),
  audioSource: path.relative(root, audioSource),
  musicAndSfxIncluded: Boolean(mixPath),
  final: path.relative(root, finalPath),
};
fs.writeFileSync(path.join(finalDir, `${slug}.render-info.json`), JSON.stringify(meta, null, 2) + '\n');
console.log('FINAL VERIFIED:', JSON.stringify(meta, null, 2));
