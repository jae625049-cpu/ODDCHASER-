#!/usr/bin/env node
// Post-render signal QC. It catches technical visual failures; it cannot certify artistic quality.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const input = process.argv[2];
if (!input) { console.error('Usage: node tools/qc/perceptual-video-qc.mjs <video.mp4> [report.json]'); process.exit(2); }
const video = path.resolve(input);
if (!fs.existsSync(video)) throw new Error(`Video does not exist: ${video}`);
const run = (bin, args) => {
  const r = spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${bin} failed: ${r.stderr || r.stdout}`);
  return r;
};
const probe = JSON.parse(run('ffprobe', ['-v','error','-show_entries','format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels','-of','json',video]).stdout);
const videoStream = (probe.streams || []).find(s => s.codec_type === 'video');
const audioStream = (probe.streams || []).find(s => s.codec_type === 'audio');
const duration = Number(probe.format?.duration || 0);
const size = Number(probe.format?.size || fs.statSync(video).size);
const errors = [], warnings = [];
if (!videoStream) errors.push('NO_VIDEO_STREAM');
if (!audioStream) errors.push('NO_AUDIO_STREAM');
if (!(duration > 0.5)) errors.push('INVALID_DURATION');
if (videoStream && (Number(videoStream.width) < 1280 || Number(videoStream.height) < 720)) warnings.push('LOW_RESOLUTION');
if (size < Math.max(10_000, duration * 1_000)) errors.push('SUSPICIOUSLY_SMALL_FILE');
const scan = run('ffmpeg', ['-hide_banner','-i',video,'-vf','blackdetect=d=0.20:pix_th=0.02,freezedetect=n=-55dB:d=1.0','-an','-f','null','-']);
const log = scan.stderr || '';
const blackStarts = [...log.matchAll(/black_start:([0-9.]+)/g)].map(m => Number(m[1]));
const blackEnds = [...log.matchAll(/black_end:([0-9.]+)/g)].map(m => Number(m[1]));
const blackDurations = [...log.matchAll(/black_duration:([0-9.]+)/g)].map(m => Number(m[1]));
const frozenStarts = [...log.matchAll(/freeze_start:([0-9.]+)/g)].map(m => Number(m[1]));
const frozenDurations = [...log.matchAll(/freeze_duration:([0-9.]+)/g)].map(m => Number(m[1]));
const blackSegments = blackStarts.map((start, i) => ({ start, end: blackEnds[i] ?? null, duration: blackDurations[i] ?? null }));
const frozenSegments = frozenStarts.map((start, i) => ({ start, duration: frozenDurations[i] ?? null }));
const totalBlack = blackDurations.reduce((sum, n) => sum + n, 0);
const longestFreeze = Math.max(0, ...frozenDurations);
if (totalBlack > Math.max(0.75, duration * 0.02)) errors.push('LONG_BLACK_INTERVAL');
else if (totalBlack > 0.2) warnings.push('BLACK_INTERVALS_DETECTED');
if (longestFreeze >= 4) errors.push('LONG_FROZEN_INTERVAL');
else if (longestFreeze >= 1) warnings.push('FROZEN_INTERVAL_DETECTED');
const report = {
  status: errors.length ? 'FAIL' : warnings.length ? 'PASS_WITH_WARNINGS' : 'PASS',
  input: path.basename(video), durationSeconds: Number(duration.toFixed(3)), fileSizeBytes: size,
  video: videoStream || null, audio: audioStream || null,
  black: { totalSeconds: Number(totalBlack.toFixed(3)), segments: blackSegments },
  freeze: { longestSeconds: Number(longestFreeze.toFixed(3)), segments: frozenSegments },
  errors, warnings,
  limitations: [
    'Signal-level checks only: they cannot judge acting, staging, semantic fit, or style quality.',
    'Static title cards and deliberate holds may be flagged as freezes; review flagged intervals.',
    'A passing report does not replace full-video playback and human visual review.'
  ]
};
console.log(JSON.stringify(report, null, 2));
if (process.argv[3]) fs.writeFileSync(path.resolve(process.argv[3]), JSON.stringify(report, null, 2) + '\\n');
if (errors.length) process.exit(1);
