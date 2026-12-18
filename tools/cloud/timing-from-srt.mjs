// Create the engine's timing.json by aligning the ordered episode shot narration to SRT word timestamps.
// Usage: node tools/cloud/timing-from-srt.mjs <slug> <subtitle-path> <voiceover-path>
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const [slug, subtitlePath, voiceoverPath] = process.argv.slice(2);
if (!slug || !subtitlePath || !voiceoverPath) {
  console.error('Usage: node tools/cloud/timing-from-srt.mjs <slug> <subtitle-path> <voiceover-path>');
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
const subtitle = insideRepo(subtitlePath);
const voiceover = insideRepo(voiceoverPath);
const folder = path.join(root, 'public', 'episodes', slug);
const episodeFile = path.join(folder, 'episode.json');
for (const file of [subtitle, voiceover, episodeFile]) if (!fs.existsSync(file)) throw new Error(`Required file is missing: ${path.relative(root, file)}`);
const episode = JSON.parse(fs.readFileSync(episodeFile, 'utf8'));
if (!Array.isArray(episode.shots) || !episode.shots.length) throw new Error('episode.json must contain a non-empty shots array.');
const fps = Number(episode.fps);
if (fps !== 60) throw new Error(`Episode 001 production requires exactly 60 FPS; episode.json currently has ${fps}.`);
const tokenise = text => (text.normalize('NFKC').toLowerCase().replace(/[’]/g, "'").match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)?/gu) || []);
const parseTime = (h, m, s, ms) => Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;
const timeRE = /^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/;
const blocks = fs.readFileSync(subtitle, 'utf8').replace(/\r/g, '').split(/\n\s*\n/);
const transcript = [];
let lastStart = -1, lastEnd = 0, cueCount = 0;
for (const block of blocks) {
  const lines = block.trim().split('\n');
  const ti = lines.findIndex(line => timeRE.test(line.trim()));
  if (ti < 0) continue;
  const m = timeRE.exec(lines[ti].trim());
  const start = parseTime(m[1], m[2], m[3], m[4]);
  const end = parseTime(m[5], m[6], m[7], m[8]);
  if (start < lastStart || end <= start) throw new Error('SRT timestamps are not ordered or contain an invalid cue.');
  lastStart = start;
  lastEnd = Math.max(lastEnd, end);
  cueCount++;
  const words = tokenise(lines.slice(ti + 1).join(' '));
  words.forEach((word, i) => transcript.push({ word, time: start + (end - start) * ((i + 0.5) / words.length) }));
}
if (!cueCount || !transcript.length) throw new Error('No valid SRT cues or transcript words were found.');

const flat = [];
episode.shots.forEach((shot, index) => {
  const words = tokenise(shot.vo || '');
  if (!words.length) throw new Error(`Shot ${index} has no vo text. This SRT aligner requires every shot to carry narration; move silent holds into adjacent shots or time them separately.`);
  words.forEach(word => flat.push({ word, shot: index }));
});
const scriptWords = flat.map(x => x.word);
// Longest-common-subsequence alignment tolerates punctuation and a few subtitle transcription differences.
const n = scriptWords.length, m = transcript.length;
const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
for (let i = 1; i <= n; i++) {
  for (let j = 1; j <= m; j++) {
    dp[i][j] = scriptWords[i - 1] === transcript[j - 1].word
      ? dp[i - 1][j - 1] + 1
      : Math.max(dp[i - 1][j], dp[i][j - 1]);
  }
}
const pairs = [];
let i = n, j = m;
while (i && j) {
  if (scriptWords[i - 1] === transcript[j - 1].word && dp[i][j] === dp[i - 1][j - 1] + 1) {
    pairs.push([i - 1, j - 1]); i--; j--;
  } else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
  else j--;
}
pairs.reverse();
const coverage = pairs.length / Math.max(1, n);
if (coverage < 0.96) throw new Error(`Only ${(coverage * 100).toFixed(1)}% of narration words aligned to the SRT (${pairs.length}/${n}). Fix the narration/SRT or shot text before timing the episode.`);

const wordTimes = new Array(n);
for (const [scriptIndex, transcriptIndex] of pairs) wordTimes[scriptIndex] = transcript[transcriptIndex].time;
const matched = pairs.map(([si, ti]) => ({ i: si, t: transcript[ti].time }));
for (let k = 0; k < n; k++) {
  if (wordTimes[k] !== undefined) continue;
  let left = null, right = null;
  for (let a = matched.length - 1; a >= 0; a--) if (matched[a].i < k) { left = matched[a]; break; }
  for (let a = 0; a < matched.length; a++) if (matched[a].i > k) { right = matched[a]; break; }
  if (left && right) wordTimes[k] = left.t + (right.t - left.t) * ((k - left.i) / (right.i - left.i));
  else if (right) wordTimes[k] = Math.max(0, right.t - (right.i - k) * 0.28);
  else if (left) wordTimes[k] = Math.min(lastEnd, left.t + (k - left.i) * 0.28);
  else wordTimes[k] = (k / Math.max(1, n - 1)) * lastEnd;
}
for (let k = 1; k < n; k++) wordTimes[k] = Math.max(wordTimes[k], wordTimes[k - 1] + 0.001);

const ffprobe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', voiceover], { encoding: 'utf8' });
if (ffprobe.status !== 0) throw new Error(`ffprobe failed: ${ffprobe.stderr}`);
const audioDuration = Number(ffprobe.stdout.trim());
if (!Number.isFinite(audioDuration) || audioDuration <= 0) throw new Error('Could not read the voiceover MP3 duration.');
if (Math.abs(audioDuration - lastEnd) > 2.0) throw new Error(`SRT final cue ${lastEnd.toFixed(3)}s differs from MP3 duration ${audioDuration.toFixed(3)}s by more than 2 seconds.`);

const shotStarts = new Array(episode.shots.length);
let cursor = 0;
for (let si = 0, tokenIndex = 0; si < episode.shots.length; si++) {
  const count = tokenise(episode.shots[si].vo).length;
  const firstWordTime = wordTimes[tokenIndex];
  const proposed = si === 0 ? 0 : Math.max(0, firstWordTime - 0.12);
  const snapped = Math.round(proposed * fps) / fps;
  if (si && snapped <= cursor + 0.15) throw new Error(`Shot ${si} begins too close to the previous shot. Merge/rebalance the shot narration; minimum spacing is 0.15 seconds.`);
  shotStarts[si] = snapped;
  cursor = snapped;
  tokenIndex += count;
}
if (audioDuration - shotStarts[shotStarts.length - 1] < 0.2) throw new Error('The final shot has no usable duration before the MP3 ends.');

const shots = [];
let globalToken = 0;
for (let si = 0; si < episode.shots.length; si++) {
  const wordList = tokenise(episode.shots[si].vo);
  const start = shotStarts[si];
  const end = si + 1 < shotStarts.length ? shotStarts[si + 1] : audioDuration;
  const words = wordList.map(word => {
    const cue = [word, Number((wordTimes[globalToken] - start).toFixed(3))];
    globalToken++;
    return cue;
  });
  shots.push({ start: Number(start.toFixed(4)), dur: Number((end - start).toFixed(4)), section: 0, words });
}
const timing = {
  fps,
  total: Number(audioDuration.toFixed(3)),
  shots,
  sections: [{ file: path.relative(root, voiceover).replace(/\\/g, '/'), start: 0, dur: Number(audioDuration.toFixed(3)) }],
  source: { subtitle: path.relative(root, subtitle).replace(/\\/g, '/'), voiceover: path.relative(root, voiceover).replace(/\\/g, '/'), transcriptCoverage: Number((coverage * 100).toFixed(2)) },
};
fs.writeFileSync(path.join(folder, 'timing.json'), JSON.stringify(timing, null, 2) + '\n');
console.log(JSON.stringify({ status: 'TIMING_CREATED', slug, shots: shots.length, words: n, aligned: pairs.length, coveragePercent: Number((coverage * 100).toFixed(2)), srtDurationSeconds: lastEnd, voiceoverDurationSeconds: audioDuration, timingPath: path.relative(root, path.join(folder, 'timing.json')) }, null, 2));
