#!/usr/bin/env node
// Generates dense timeline contact sheets in one FFmpeg decode pass.
// Every half-second sample is indexed back to the shot that owns that timestamp.
// Usage: node tools/qc/contact-sheet.mjs <final.mp4> <timing.json> [output-dir]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { planContactSheets } from './contact-sheet-plan.mjs';

const [video, timingFile, outputArg] = process.argv.slice(2);
if (!video || !timingFile) {
  console.error('Usage: node tools/qc/contact-sheet.mjs <final.mp4> <timing.json> [output-dir]');
  process.exit(2);
}
if (!fs.existsSync(video) || !fs.existsSync(timingFile)) throw new Error('Video and timing.json must both exist.');
const timing = JSON.parse(fs.readFileSync(timingFile, 'utf8'));
const fps = Number(timing.fps);
if (fps !== 60 || !Array.isArray(timing.shots)) throw new Error('Contact sheet requires 60 FPS timing with a shots array.');
const duration = Number(timing.total);
if (!Number.isFinite(duration) || duration <= 0) throw new Error('Invalid timeline duration.');

const reviewRate = 2; // two visual samples per second; dense enough to expose transient overlay/transition defects.
const sampleCount = Math.ceil(duration * reviewRate);
const samples = Array.from({ length: sampleCount }, (_, index) => {
  const seconds = Math.min(duration, index / reviewRate);
  const shotIndex = timing.shots.findIndex(shot => seconds >= Number(shot.start) && seconds < Number(shot.start) + Number(shot.dur));
  return {
    sample: index + 1,
    seconds: Number(seconds.toFixed(3)),
    frame: Math.min(Math.ceil(duration * fps) - 1, Math.round(seconds * fps)),
    shotIndex: shotIndex >= 0 ? shotIndex + 1 : null,
    shotId: shotIndex >= 0 ? timing.shots[shotIndex].id || `shot-${shotIndex + 1}` : null,
  };
});

const outDir = outputArg || path.join(path.dirname(video), 'post-render-review');
fs.mkdirSync(outDir, { recursive: true });
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oddchaser-postqc-'));
const metadataFile = path.join(tempDir, 'visual-signal.txt');
for (const name of fs.readdirSync(outDir)) {
  if (/^timeline-sheet-\d+\.jpg$/.test(name) || name === 'contact-sheet-index.json') fs.rmSync(path.join(outDir, name));
}
const perSheet = 15;
const { sheetCount, paddingFrames } = planContactSheets(sampleCount, perSheet);
const outputPattern = path.join(outDir, 'timeline-sheet-%02d.jpg');
// The fps filter can emit one fewer sample than ceil(duration * rate) at EOF.
// Add blank safety frames AFTER metadata collection so the final partial tile is
// flushed without inventing visual-signal samples or duplicating the last frame.
const filter = `fps=${reviewRate},signalstats,metadata=print:file=${metadataFile},tpad=stop_mode=add:stop=${paddingFrames}:color=0x202638,scale=480:270:force_original_aspect_ratio=decrease,pad=480:270:(ow-iw)/2:(oh-ih)/2:color=black,tile=3x5:nb_frames=${perSheet}:padding=10:margin=10:color=0x202638`;
const result = spawnSync('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-y', '-i', video,
  '-vf', filter, '-fps_mode', 'vfr', '-frames:v', String(sheetCount), '-q:v', '3', outputPattern,
], { stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) throw new Error('FFmpeg could not generate dense timeline contact sheets.');

const rawMetrics = fs.existsSync(metadataFile) ? fs.readFileSync(metadataFile, 'utf8') : '';
const visualSamples = rawMetrics.split(/(?=frame:\d+)/).map(block => {
  const time = block.match(/pts_time:([\d.]+)/);
  const y = block.match(/lavfi\.signalstats\.YAVG=([\d.]+)/);
  const low = block.match(/lavfi\.signalstats\.YLOW=([\d.]+)/);
  const high = block.match(/lavfi\.signalstats\.YHIGH=([\d.]+)/);
  return time && y ? { seconds:Number(time[1]), yavg:Number(y[1]), ylow:low?Number(low[1]):null, yhigh:high?Number(high[1]):null } : null;
}).filter(Boolean);
const signalBySecond = new Map(visualSamples.map(sample => [Math.round(sample.seconds * reviewRate), sample]));
for (const sample of samples) Object.assign(sample, signalBySecond.get(sample.sample - 1) || {});
const darkSamples = visualSamples.filter(sample => sample.yavg < 24);
const brightSamples = visualSamples.filter(sample => sample.yavg > 232);
const visualSignal = { tool:'ODDCHASER Visual Signal QC', video, sampling:`${reviewRate} frames per second`, sampleCount:visualSamples.length, darkSampleCount:darkSamples.length, brightSampleCount:brightSamples.length, meanLuma:visualSamples.length?Number((visualSamples.reduce((sum,x)=>sum+x.yavg,0)/visualSamples.length).toFixed(2)):null, possibleDarkSamples:darkSamples.map(x=>x.seconds), possibleHighlightClipping:brightSamples.map(x=>x.seconds), notes:['Brightness statistics are advisory; intentional night scenes and bright cards must be reviewed in context.','This signal scan does not replace visual review of the contact sheets.'] };
fs.writeFileSync(path.join(outDir, 'visual-signal.json'), JSON.stringify(visualSignal, null, 2) + '\n');

const sheets = [];
for (let sheet = 0; sheet < sheetCount; sheet++) {
  const subset = samples.slice(sheet * perSheet, (sheet + 1) * perSheet);
  const filename = `timeline-sheet-${String(sheet + 1).padStart(2, '0')}.jpg`;
  const filepath = path.join(outDir, filename);
  if (!fs.existsSync(filepath)) throw new Error(`Expected contact sheet is missing: ${filepath}`);
  sheets.push({ file: filename, samples: subset });
}
const index = {
  schemaVersion: 2,
  video,
  timing: timingFile,
  fps,
  sampleRatePerSecond: reviewRate,
  sampleCount,
  shotCount: timing.shots.length,
  sheetCount,
  sheets,
  notes: ['Each cell is a timeline sample, not a full-frame exhaustive inspection.', 'Use shotId and seconds to locate potential defects in the source timeline.', 'Brightness metrics are collected in the same decode pass as the contact sheets.'],
};
fs.writeFileSync(path.join(outDir, 'contact-sheet-index.json'), JSON.stringify(index, null, 2) + '\n');
console.log(`CONTACT SHEETS PASS: ${sampleCount} timeline samples across ${sheetCount} sheets (${reviewRate} FPS visual sampling); ${darkSamples.length} dark and ${brightSamples.length} bright candidates.`);
fs.rmSync(tempDir, { recursive:true, force:true });
