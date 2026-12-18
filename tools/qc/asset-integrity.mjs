#!/usr/bin/env node
/**
 * Deterministic repository/episode source integrity gate.
 * This intentionally uses only Node's built-ins; it introduces no API or paid service.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const slug = process.argv[2];
if (!slug) throw new Error('Usage: node tools/qc/asset-integrity.mjs <episode-slug> [voiceover-path] [subtitle-path]');
const suppliedVoicePath = process.argv[3] || `assets/${slug}/voiceover.mp3`;
const suppliedSrtPath = process.argv[4] || `assets/${slug}/subtitles.srt`;
const safeSource = raw => { const resolved = path.resolve(root, raw); return resolved === root || resolved.startsWith(root + path.sep) ? resolved : null; };
const episodeDir = path.join(root, 'public', 'episodes', slug);
const episodePath = path.join(episodeDir, 'episode.json');
const timingPath = path.join(episodeDir, 'timing.json');
const srtPath = safeSource(suppliedSrtPath);
const voicePath = safeSource(suppliedVoicePath);
const errors = [];
const checks = [];
const record = (name, ok, detail = '') => {
  checks.push({ name, status: ok ? 'PASS' : 'FAIL', detail });
  if (!ok) errors.push(`${name}: ${detail}`);
};
const readJson = (file, label) => {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { record(label, false, `${file} — ${error.message}`); return null; }
};
const exists = (file, label, minBytes = 1) => {
  try {
    const stat = fs.statSync(file);
    record(label, stat.isFile() && stat.size >= minBytes, `path=${path.relative(root, file)} bytes=${stat.size}`);
    return stat.isFile() && stat.size >= minBytes;
  } catch {
    record(label, false, `missing: ${path.relative(root, file)}`);
    return false;
  }
};
const safeRepoPath = (value) => {
  if (typeof value !== 'string' || !value.trim()) return null;
  const resolved = path.resolve(root, value);
  return resolved === root || resolved.startsWith(root + path.sep) ? resolved : null;
};

const episodeExists = exists(episodePath, 'episode.json exists');
const timingExists = exists(timingPath, 'timing.json exists');
const srtExists = srtPath ? exists(srtPath, 'subtitle source exists') : (record('subtitle source path', false, 'path escapes repository'), false);
const voiceExists = voicePath ? exists(voicePath, 'voiceover source exists', 16 * 1024) : (record('voiceover source path', false, 'path escapes repository'), false);
const episode = episodeExists ? readJson(episodePath, 'episode.json parses') : null;
const timing = timingExists ? readJson(timingPath, 'timing.json parses') : null;

if (episode) {
  const shots = Array.isArray(episode.shots) ? episode.shots : [];
  record('episode identity', episode.slug === slug, `slug=${episode.slug || '(missing)'}`);
  record('episode shot list', shots.length > 0, `shots=${shots.length}`);
  record('episode frame rate', Number(episode.fps) === 60, `fps=${episode.fps}`);
  const ids = shots.map((shot, index) => shot?.id ?? `#${index + 1}`);
  record('episode shot IDs', new Set(ids).size === ids.length, `unique=${new Set(ids).size}/${ids.length}`);
}

if (timing) {
  const shots = Array.isArray(timing.shots) ? timing.shots : [];
  const sections = Array.isArray(timing.sections) ? timing.sections : [];
  record('timing frame rate', Number(timing.fps) === 60, `fps=${timing.fps}`);
  record('timing total duration', Number.isFinite(Number(timing.total)) && Number(timing.total) > 0, `total=${timing.total}`);
  record('timing shot list', shots.length > 0, `shots=${shots.length}`);
  if (episode) record('episode/timing shot count', shots.length === episode.shots.length, `episode=${episode.shots.length}, timing=${shots.length}`);
  let contiguous = true;
  for (let index = 0; index < shots.length; index++) {
    const shot = shots[index];
    const start = Number(shot?.start);
    const dur = Number(shot?.dur);
    if (!Number.isFinite(start) || !Number.isFinite(dur) || dur <= 0) contiguous = false;
    if (index && Math.abs(start - (Number(shots[index - 1].start) + Number(shots[index - 1].dur))) > 0.002) contiguous = false;
  }
  record('timing shot continuity', contiguous, `checked=${shots.length}`);
  const sectionPathsSafe = sections.length > 0 && sections.every(section => {
    const resolved = safeRepoPath(section?.file);
    return resolved && fs.existsSync(resolved) && fs.statSync(resolved).isFile();
  });
  record('narration timing source paths', sectionPathsSafe, `sections=${sections.length}`);
}

if (srtExists) {
  const source = fs.readFileSync(srtPath, 'utf8').replace(/^\uFEFF/, '').replace(/\r/g, '');
  const blocks = source.split(/\n\s*\n/).map(block => block.trim()).filter(Boolean);
  const cues = [];
  const toMs = (value) => {
    const match = value.match(/^(\d{2}):(\d{2}):(\d{2}),(\d{3})$/);
    if (!match) return NaN;
    return (((Number(match[1]) * 60 + Number(match[2])) * 60 + Number(match[3])) * 1000) + Number(match[4]);
  };
  let valid = blocks.length > 0;
  for (const block of blocks) {
    const lines = block.split('\n');
    const timestampLine = lines.find(line => line.includes('-->'));
    const match = timestampLine?.match(/(\d{2}:\d{2}:\d{2},\d{3})\s+-->\s+(\d{2}:\d{2}:\d{2},\d{3})/);
    if (!match) { valid = false; continue; }
    const start = toMs(match[1]);
    const end = toMs(match[2]);
    const textLines = lines.slice(lines.indexOf(timestampLine) + 1).join(' ').trim();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || !textLines) valid = false;
    cues.push({ start, end });
  }
  for (let i = 1; i < cues.length; i++) if (cues[i].start < cues[i - 1].start) valid = false;
  record('SRT cue integrity', valid, `cues=${cues.length}; ordered, positive-duration and non-empty`);
}

if (voiceExists) {
  const header = fs.readFileSync(voicePath).subarray(0, 3);
  const hasId3 = header.toString('ascii') === 'ID3';
  const bytes = fs.readFileSync(voicePath).subarray(0, 2);
  const hasMpegSync = bytes.length === 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
  record('MP3 container signature', hasId3 || hasMpegSync, `ID3=${hasId3}, MPEG-frame-sync=${hasMpegSync}`);
}

const result = {
  schemaVersion: 1,
  tool: 'ODDCHASER Asset Integrity Gate',
  episode: slug,
  checkedAt: new Date().toISOString(),
  status: errors.length ? 'FAIL' : 'PASS',
  checkCount: checks.length,
  failureCount: errors.length,
  checks,
  errors,
};
const reportPath = path.join(root, 'out', slug, 'asset-integrity.json');
fs.mkdirSync(path.dirname(reportPath), { recursive: true });
fs.writeFileSync(reportPath, JSON.stringify(result, null, 2) + '\n');
for (const check of checks) console.log(`${check.status} ${check.name}${check.detail ? ` — ${check.detail}` : ''}`);
console.log(`ASSET INTEGRITY ${result.status} | ${checks.length} checks | ${errors.length} failures`);
console.log(`Report: ${path.relative(root, reportPath)}`);
if (errors.length) process.exit(1);
