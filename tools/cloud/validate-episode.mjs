// Preflight gate: verify the episode JSON, timeline, SRT transcript and exact MP3 before starting 12 render workers.
// Usage: node tools/cloud/validate-episode.mjs <slug> <voiceover-path> <subtitle-path>
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const [slug, voiceoverPath, subtitlePath] = process.argv.slice(2);
if (!slug || !voiceoverPath || !subtitlePath) {
  console.error('Usage: node tools/cloud/validate-episode.mjs <slug> <voiceover-path> <subtitle-path>');
  process.exit(2);
}
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Slug must use lowercase letters, digits and single hyphens only.');
const root = process.cwd();
const insideRepo = raw => {
  const normalized = path.normalize(raw);
  if (path.isAbsolute(raw) || normalized === '..' || normalized.startsWith(`..${path.sep}`)) throw new Error(`Path must be repository-relative and stay inside the checkout: ${raw}`);
  const resolved = path.resolve(root, normalized);
  if (!resolved.startsWith(root + path.sep)) throw new Error(`Path escapes the checkout: ${raw}`);
  return resolved;
};
if (!/\.mp3$/i.test(voiceoverPath)) throw new Error('voiceover-path must end in .mp3');
if (!/\.srt$/i.test(subtitlePath)) throw new Error('subtitle-path must end in .srt');
const voice = insideRepo(voiceoverPath);
const srtFile = insideRepo(subtitlePath);
const episodeFile = path.join(root, 'public', 'episodes', slug, 'episode.json');
const timingFile = path.join(root, 'public', 'episodes', slug, 'timing.json');
for (const file of [voice, srtFile, episodeFile, timingFile]) if (!fs.existsSync(file)) throw new Error(`Required production file is missing: ${path.relative(root, file)}`);
const episode = JSON.parse(fs.readFileSync(episodeFile, 'utf8'));
const timing = JSON.parse(fs.readFileSync(timingFile, 'utf8'));
if (!Array.isArray(episode.shots) || episode.shots.length === 0) throw new Error('episode.json has no shots.');
if (!Array.isArray(timing.shots) || timing.shots.length !== episode.shots.length) throw new Error(`Shot count mismatch: episode=${episode.shots.length}, timing=${(timing.shots || []).length}.`);
const fps = Number(timing.fps);
const total = Number(timing.total);
if (!Number.isFinite(total) || total <= 0) throw new Error('timing.json must contain a positive total duration.');
if (fps !== 60 || Number(episode.fps) !== 60) throw new Error(`Production requires exactly 60 FPS; episode.json=${episode.fps}, timing.json=${timing.fps}.`);
if (fps !== Number(episode.fps)) throw new Error(`FPS mismatch: episode.json uses ${episode.fps || 60}, timing.json uses ${fps}. Regenerate timing-from-srt.`);
let prevEnd = 0;
for (let i = 0; i < timing.shots.length; i++) {
  const shot = timing.shots[i];
  if (!Number.isFinite(Number(shot.start)) || !Number.isFinite(Number(shot.dur)) || Number(shot.start) < 0 || Number(shot.dur) <= 0) throw new Error(`Invalid start/dur at timing.shots[${i}].`);
  if (i && Math.abs(Number(shot.start) - prevEnd) > Math.max(0.05, 1 / fps + 0.005)) throw new Error(`Timeline gap/overlap before shot ${i}; repair timing.json before rendering.`);
  prevEnd = Number(shot.start) + Number(shot.dur);
}
if (Math.abs(prevEnd - total) > Math.max(0.05, 1 / fps + 0.005)) throw new Error(`Last shot ends at ${prevEnd.toFixed(3)}s but timing.total is ${total.toFixed(3)}s.`);
const voText = episode.shots.map(s => s.vo || '').join(' ');
if (!voText.trim()) throw new Error('No narration text found in episode.json shot vo fields.');
const normalizeTokens = text => (text.normalize('NFKC').toLowerCase().replace(/[’]/g, "'").match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)?/gu) || []);
const narrationTokens = normalizeTokens(voText);
const srt = fs.readFileSync(srtFile, 'utf8').replace(/\r/g, '');
const timeRE = /^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/;
const toSeconds = (h, m, s, ms) => Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;
let lastEnd = 0, lastStart = -1, subtitleText = '', cueCount = 0;
for (const block of srt.split(/\n\s*\n/)) {
  const lines = block.trim().split('\n');
  const timeIndex = lines.findIndex(line => timeRE.test(line.trim()));
  if (timeIndex < 0) continue;
  const match = timeRE.exec(lines[timeIndex].trim());
  const start = toSeconds(match[1], match[2], match[3], match[4]);
  const end = toSeconds(match[5], match[6], match[7], match[8]);
  if (start < lastStart || end <= start) throw new Error('SRT timestamps are not ordered or contain an invalid cue.');
  lastStart = start;
  lastEnd = Math.max(lastEnd, end);
  cueCount++;
  subtitleText += ' ' + lines.slice(timeIndex + 1).join(' ');
}
if (!cueCount) throw new Error('No valid SRT timecode cues found.');
const subtitleTokens = normalizeTokens(subtitleText);
// Ordered coverage check. Some caption files omit punctuation or duplicate a short word; allow a small mismatch.
let si = 0, matched = 0;
for (const token of narrationTokens) {
  let found = -1;
  for (let j = si; j < Math.min(subtitleTokens.length, si + 9); j++) {
    if (subtitleTokens[j] === token) { found = j; break; }
  }
  if (found >= 0) { matched++; si = found + 1; }
}
const coverage = narrationTokens.length ? matched / narrationTokens.length : 0;
if (coverage < 0.96) throw new Error(`SRT transcript matches only ${(coverage * 100).toFixed(1)}% of narration words (${matched}/${narrationTokens.length}). Fix the transcript/script match before rendering.`);
const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', voice], { encoding: 'utf8' });
if (probe.status !== 0) throw new Error(`ffprobe could not inspect the MP3: ${probe.stderr}`);
const audioDuration = Number(probe.stdout.trim());
if (!Number.isFinite(audioDuration) || audioDuration <= 0) throw new Error('Could not read a valid MP3 duration.');
if (Math.abs(audioDuration - total) > 0.35) throw new Error(`MP3 duration ${audioDuration.toFixed(3)}s differs from timeline total ${total.toFixed(3)}s. Fix timing before launching render workers.`);
if (Math.abs(lastEnd - audioDuration) > 2.0) throw new Error(`The SRT ends at ${lastEnd.toFixed(3)}s, MP3 is ${audioDuration.toFixed(3)}s. Check the subtitle timing/end coverage.`);
console.log(JSON.stringify({ status: 'PASS', slug, shots: episode.shots.length, fps, totalSeconds: total, audioSeconds: audioDuration, srtCues: cueCount, transcriptCoverage: Number((coverage * 100).toFixed(2)) }, null, 2));
