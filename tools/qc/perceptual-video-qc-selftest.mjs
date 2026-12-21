#!/usr/bin/env node
// Synthetic clips only: verifies signal detection without rendering an episode.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'oddchaser-video-qc-'));
function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner','-loglevel','error','-y',...args], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr || 'ffmpeg fixture generation failed');
}
function qc(file) {
  const r = spawnSync(process.execPath, ['tools/qc/perceptual-video-qc.mjs', file], { cwd: ROOT, encoding: 'utf8' });
  let report;
  try { report = JSON.parse(r.stdout); } catch { throw new Error(r.stderr || r.stdout); }
  return { code: r.status, report };
}
try {
  const moving = path.join(temp, 'moving.mp4'), black = path.join(temp, 'black.mp4');
  ffmpeg(['-f','lavfi','-i','testsrc2=size=320x180:rate=10:duration=2','-f','lavfi','-i','sine=frequency=440:duration=2','-shortest','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',moving]);
  ffmpeg(['-f','lavfi','-i','color=c=black:s=320x180:r=10:d=2','-f','lavfi','-i','sine=frequency=440:duration=2','-shortest','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',black]);
  const good = qc(moving), bad = qc(black);
  assert.equal(good.code, 0, 'moving fixture should pass');
  assert.ok(['PASS','PASS_WITH_WARNINGS'].includes(good.report.status));
  assert.notEqual(bad.code, 0, 'all-black fixture must be blocked');
  assert.ok(bad.report.errors.includes('LONG_BLACK_INTERVAL'));
  console.log('PERCEPTUAL VIDEO SIGNAL QC — PASS | normal clip accepted | black clip blocked');
} finally { fs.rmSync(temp, { recursive: true, force: true }); }
