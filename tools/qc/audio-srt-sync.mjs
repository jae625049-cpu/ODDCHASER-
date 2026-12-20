#!/usr/bin/env node
// Non-rendering voiceover/SRT timing QC. Requires ffmpeg + ffprobe; never invokes Remotion.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseSrt, analyzeCueSilence } from './audio-srt-sync-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const positional = process.argv.slice(2).filter(x => !x.startsWith('--'));
const [audioArg, srtArg] = positional;
const audio = audioArg ? path.resolve(audioArg) : '';
const srt = srtArg ? path.resolve(srtArg) : '';
const run = (cmd, commandArgs) => {
  const r = spawnSync(cmd, commandArgs, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (r.error) throw new Error('Cannot run ' + cmd + ': ' + r.error.message);
  if (r.status !== 0) throw new Error(cmd + ' failed: ' + (r.stderr || r.stdout));
  return r;
};
function main() {
  if (!audio || !srt) throw new Error('Usage: node tools/qc/audio-srt-sync.mjs <voiceover.mp3> <subtitles.srt>');
  for (const file of [audio, srt]) if (!fs.existsSync(file)) throw new Error('Missing input: ' + file);
  const probe = run('ffprobe', ['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',audio]);
  const duration = Number(probe.stdout.trim());
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('Could not determine voiceover duration.');
  const cues = parseSrt(fs.readFileSync(srt, 'utf8'));
  if (!cues.length) throw new Error('No valid SRT cues were found.');
  const detect = run('ffmpeg', ['-hide_banner','-nostats','-loglevel','info','-i',audio,'-af','silencedetect=noise=-50dB:d=0.18','-f','null','-']);
  const log = detect.stderr || '';
  const silences = [];
  let openSilence = null;
  const events = [...log.matchAll(/silence_start:\s*([0-9.]+)|silence_end:\s*([0-9.]+)/g)];
  for (const event of events) {
    if (event[1] !== undefined) openSilence = Number(event[1]);
    else if (event[2] !== undefined && openSilence !== null) {
      const end = Number(event[2]);
      if (end > openSilence) silences.push({ start: openSilence, end });
      openSilence = null;
    }
  }
  if (openSilence !== null && duration > openSilence) silences.push({ start: openSilence, end: duration });
  const report = {
    generatedAt: new Date().toISOString(),
    audio: path.relative(ROOT, audio),
    subtitles: path.relative(ROOT, srt),
    audioDurationSeconds: Number(duration.toFixed(3)),
    detection: { filter: 'silencedetect', thresholdDb: -50, minimumSilenceSeconds: 0.18, interpretation: 'advisory-only' },
    ...analyzeCueSilence(cues, silences, duration),
    note: 'Silence detection is a timing-risk signal, not forced phoneme alignment. Natural pauses and quiet speech require human listening.',
  };
  const out = path.join(ROOT, 'out', 'qc', 'audio-srt-sync.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  if (report.status === 'FAIL') process.exitCode = 1;
}
try { main(); } catch (error) { console.error(error.message); process.exit(2); }
