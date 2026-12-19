#!/usr/bin/env node
// Replaces an exact frame-aligned shot range in a master MP4 using a rerendered clip.
// Original master audio is preserved; output is always a new file.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const [sourceArg, clipArg, startArg, endArg, outputArg] = process.argv.slice(2);
if (!sourceArg || !clipArg || startArg === undefined || endArg === undefined || !outputArg) {
  console.error('Usage: npm run ai:apply-shot-repair -- <master.mp4> <rerendered-shot.mp4> <start-sec> <end-sec> <new-master.mp4>');
  process.exit(2);
}
const source = path.resolve(sourceArg), clip = path.resolve(clipArg), output = path.resolve(outputArg);
for (const p of [source, clip]) if (!fs.existsSync(p)) throw new Error(`Input not found: ${p}`);
if (output === source || output === clip) throw new Error('Output must be a new path; source and repair clip are never overwritten.');
if (fs.existsSync(output)) throw new Error(`Output already exists; choose a new path: ${output}`);

const run = (bin, args) => {
  const r = spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${bin} failed: ${(r.stderr || '').slice(-5000)}`);
  return r.stdout || '';
};
const probe = p => JSON.parse(run('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', p]));
const fpsOf = stream => {
  const text = stream.avg_frame_rate || stream.r_frame_rate || '';
  const [n, d] = text.split('/').map(Number);
  const fps = n / d;
  if (!Number.isFinite(fps) || fps <= 0) throw new Error(`Invalid frame rate: ${text}`);
  return { text, fps };
};
const frameCountOf = stream => {
  const count = Number(stream.nb_read_frames ?? stream.nb_frames);
  if (!Number.isSafeInteger(count) || count <= 0) throw new Error('Could not determine a positive decoded video frame count.');
  return count;
};

const a = probe(source), b = probe(clip);
const av = a.streams.find(x => x.codec_type === 'video'), bv = b.streams.find(x => x.codec_type === 'video');
if (!av || !bv) throw new Error('Both inputs must contain a video stream.');
const { text: fpsText, fps } = fpsOf(av);
if (Math.abs(fps - 60) > 0.001) throw new Error(`Master must be 60 FPS; detected ${fpsText}.`);
if (Number(bv.width) !== Number(av.width) || Number(bv.height) !== Number(av.height)) {
  throw new Error(`Repair dimensions ${bv.width}x${bv.height} do not match master ${av.width}x${av.height}.`);
}
const clipFps = fpsOf(bv);
if (Math.abs(clipFps.fps - fps) > 0.001) throw new Error(`Repair frame rate ${clipFps.text} does not match master ${fpsText}.`);

const start = Number(startArg), end = Number(endArg), duration = Number(a.format.duration);
const sourceFrames = frameCountOf(av), clipFrames = frameCountOf(bv);
if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(duration) || start < 0 || end <= start || end > duration + 0.001) {
  throw new Error('Invalid repair time range.');
}
const startFrame = Math.round(start * fps), endFrame = Math.round(end * fps), expected = endFrame - startFrame;
if (Math.abs(start - startFrame / fps) > 0.0005 || Math.abs(end - endFrame / fps) > 0.0005) {
  throw new Error('Repair range must align exactly to 60 FPS frame boundaries.');
}
if (endFrame > sourceFrames || expected <= 0) throw new Error('Repair range exceeds the source frame range.');
if (clipFrames !== expected) throw new Error(`Repair clip has ${clipFrames} frames; expected exactly ${expected} for [${startFrame}, ${endFrame}).`);

fs.mkdirSync(path.dirname(output), { recursive: true });
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'oddchaser-shot-repair-'));
try {
  // Use one decode/filter/encode graph. Re-encoding three independently timestamped MP4
  // fragments and joining them with the concat demuxer can lose boundary frames on some
  // FFmpeg builds because each fragment has its own B-frame/DTS origin.
  // The concat filter operates on decoded frames and creates one continuous 60 FPS timeline.
  const graph = [], labels = [];
  const addSegment = (input, trim, label) => {
    graph.push(`[${input}:v]trim=${trim},setpts=PTS-STARTPTS[${label}]`);
    labels.push(`[${label}]`);
  };
  if (startFrame > 0) addSegment(0, `start_frame=0:end_frame=${startFrame}`, 'before');
  addSegment(1, `start_frame=0:end_frame=${expected}`, 'replacement');
  if (endFrame < sourceFrames) addSegment(0, `start_frame=${endFrame}:end_frame=${sourceFrames}`, 'after');

  let outputLabel = labels[0].slice(1, -1);
  if (labels.length > 1) {
    outputLabel = 'joined';
    graph.push(`${labels.join('')}concat=n=${labels.length}:v=1:a=0[${outputLabel}]`);
  }
  const candidate = path.join(temp, 'candidate.mp4');
  run('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', source, '-i', clip,
    '-filter_complex', graph.join(';'),
    '-map', `[${outputLabel}]`, '-map', '0:a?',
    '-map_metadata', '0',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-r', String(fps), '-fps_mode', 'cfr', '-video_track_timescale', String(Math.round(fps * 1000)),
    '-c:a', 'copy', '-movflags', '+faststart',
    candidate,
  ]);

  const c = probe(candidate), cv = c.streams.find(x => x.codec_type === 'video');
  const outFrames = frameCountOf(cv), outDur = Number(c.format.duration);
  const sourceAudio = a.streams.filter(x => x.codec_type === 'audio');
  const outputAudio = c.streams.filter(x => x.codec_type === 'audio');
  const outFps = fpsOf(cv).fps;
  if (outFrames !== sourceFrames) throw new Error(`Final frame count ${outFrames} differs from source ${sourceFrames}.`);
  if (Math.abs(outFps - fps) > 0.001) throw new Error(`Final frame rate ${outFps} differs from source ${fps}.`);
  if (Number(cv.width) !== Number(av.width) || Number(cv.height) !== Number(av.height)) throw new Error('Final video dimensions differ from the source.');
  if (outputAudio.length !== sourceAudio.length) throw new Error('Final audio stream count differs from the source.');
  if (Math.abs(outDur - duration) > 1 / fps) throw new Error(`Final duration ${outDur}s differs from source ${duration}s.`);

  fs.copyFileSync(candidate, `${output}.tmp`);
  fs.renameSync(`${output}.tmp`, output);
  console.log(JSON.stringify({
    status: 'SHOT_REPLACED', output, sourceFrames, outFrames,
    sourceDuration: duration, outputDuration: outDur,
    frameRate: fps, range: { startFrame, endFrame, frameCount: expected },
    audioPreservedFromSource: true, audioStreams: outputAudio.length, sourceOverwritten: false,
  }, null, 2));
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
