#!/usr/bin/env node
/**
 * Deterministic SRT-to-episode first-pass director.
 * It chooses only registered ODDCHASER environments and always preserves the supplied narration text.
 * It does not call an LLM, TTS provider, paid API, or remote asset service.
 *
 * Usage:
 *   node tools/production/auto-director.mjs <slug> <subtitle-path> [--title "Episode title"] [--force] [--legacy]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyProductionSystems } from './lib/production-systems.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const slug = args[0];
const subtitlePath = args[1];
const value = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
const force = args.includes('--force');
if (!slug || !subtitlePath || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  console.error('Usage: node tools/production/auto-director.mjs <slug> <subtitle-path> [--title "Episode title"] [--force]');
  process.exit(2);
}
function insideRepo(raw) {
  const normalized = path.normalize(raw);
  if (path.isAbsolute(raw) || normalized === '..' || normalized.startsWith(`..${path.sep}`)) throw new Error(`Path must be repository-relative and stay inside the checkout: ${raw}`);
  const resolved = path.resolve(ROOT, normalized);
  if (!resolved.startsWith(ROOT + path.sep)) throw new Error(`Path escapes the checkout: ${raw}`);
  return resolved;
}
const srtFile = insideRepo(subtitlePath);
if (!fs.existsSync(srtFile)) throw new Error(`SRT file not found: ${subtitlePath}`);
const dir = path.join(ROOT, 'public', 'episodes', slug);
const episodeFile = path.join(dir, 'episode.json');
if (fs.existsSync(episodeFile) && !force) throw new Error(`${path.relative(ROOT, episodeFile)} already exists. Use --force only when you intend to replace this shot plan.`);

const library = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/engine/universal-library.json'), 'utf8'));
const presets = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/engine/environment-presets.json'), 'utf8'));
const rules = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/engine/director-rules.json'), 'utf8'));
const envs = new Map(library.environments.map(e => [e.id, e]));
const envPresets = new Map(presets.environments.map(e => [e.id, e]));
for (const rule of rules.environmentRules) {
  if (!envs.has(rule.set)) throw new Error(`Director rule ${rule.id} refers to unregistered environment ${rule.set}`);
  if (!envPresets.has(rule.set)) throw new Error(`Director rule ${rule.id} has no environment preset for ${rule.set}`);
}

// ---- Story Director v2 (default). `--legacy` keeps the V4 single-actor keyword planner below, unchanged.
if (!args.includes('--legacy')) {
  const { loadTs } = await import('../qc/node-harness.mjs');
  const { parseSrt: parseSrtV2, directStory } = await import('./lib/story-director-core.mjs');
  const registry = (await loadTs('src/episode/director-registry.ts')).registrySnapshot();
  const lexicon = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/engine/story-lexicon.json'), 'utf8'));
  const cues2 = parseSrtV2(fs.readFileSync(srtFile, 'utf8'));
  const { shots: shots2, report: report2 } = directStory({ cues: cues2, registry, library, presets, rules, lexicon });
  const title2 = value('--title') || cues2.map(c => c.text).join(' ').slice(0, 72).trim();
  const episode2 = {
    slug, title: title2, fps: 60, voice: { id: 'original-user-supplied-master-audio' }, cast: registry.castDetails,
    music: [{ shot: 0, mood: 'curious', vol: 0.18 }],
    shots: shots2.map(({ director, ...rest }) => rest),
    production: { generatedBy: 'ODDCHASER story director v2', directorRulesVersion: rules.version, environmentRegistryVersion: library.version,
      subtitles: path.relative(ROOT, srtFile).replace(/\\/g, '/'), subtitleCueCount: cues2.length, subtitleEndSeconds: Number(Math.max(...cues2.map(c => c.end)).toFixed(3)),
      shotGrouping: 'sentence-aware subtitle beats; exact subtitle wording preserved', humanReviewRequired: true },
  };
  const integratedEpisode = applyProductionSystems(episode2);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(episodeFile, JSON.stringify(integratedEpisode, null, 2) + '\n');
  const full = { status: 'AUTO_DIRECTOR_PLAN_CREATED', plannedShots: shots2.length, ...report2, integratedSystems: integratedEpisode.productionSystemsReport, slug, perShot: shots2.map((s, i) => ({ shot: i, set: s.set, ...s.director })) };
  fs.writeFileSync(path.join(dir, 'auto-director-report.json'), JSON.stringify(full, null, 2) + '\n');
  const { perShot, ...summary2 } = full;
  console.log(JSON.stringify({ status: 'STORY_DIRECTOR_V2_PLAN_CREATED', ...summary2, episodePath: path.relative(ROOT, episodeFile).replace(/\\/g, '/'), note: 'First-pass plan. Review lowConfidenceDecisions; not a certified final edit.' }, null, 2));
  process.exit(0);
}

const parseTime = (h, m, s, ms) => Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;
const timeRe = /^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/;
const decodeEntities = (s) => s
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
const cleanCue = (s) => decodeEntities(s.replace(/<[^>]*>/g, '').replace(/\{\\an\d+\}/g, '').replace(/\s+/g, ' ').trim());
function parseSrt(raw) {
  const rows = [];
  let previousStart = -1;
  for (const block of raw.replace(/^\uFEFF/, '').replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = block.trim().split('\n');
    const ti = lines.findIndex(line => timeRe.test(line.trim()));
    if (ti < 0) continue;
    const m = timeRe.exec(lines[ti].trim());
    const start = parseTime(m[1], m[2], m[3], m[4]);
    const end = parseTime(m[5], m[6], m[7], m[8]);
    const text = cleanCue(lines.slice(ti + 1).join(' '));
    if (start < previousStart || end <= start) throw new Error(`SRT timestamps invalid or out of order near cue ${rows.length + 1}`);
    if (text) rows.push({ start, end, text });
    previousStart = start;
  }
  if (!rows.length) throw new Error('No readable subtitle cues were found.');
  return rows;
}
const srt = fs.readFileSync(srtFile, 'utf8');
const cues = parseSrt(srt);
const subtitleEnd = Math.max(...cues.map(c => c.end));

// Combine short subtitle fragments into cinematic beats while keeping exact word order.
function groupCues(items) {
  const out = [];
  let group = [];
  const flush = () => { if (group.length) out.push(group); group = []; };
  for (const cue of items) {
    if (!group.length) { group.push(cue); continue; }
    const first = group[0];
    const prev = group[group.length - 1];
    const span = cue.end - first.start;
    const gap = cue.start - prev.end;
    const prevSentence = /[.!?؟…]["'”’)]?$/.test(prev.text);
    const shouldBreak = gap > 0.72 || span > 5.2 || (prevSentence && span >= 2.2);
    if (shouldBreak) flush();
    group.push(cue);
    if (cue.end - group[0].start >= 4.5) flush();
  }
  flush();
  return out;
}
const groups = groupCues(cues);

const normal = s => s.toLocaleLowerCase().replace(/[’‘]/g, "'");
function chooseEnvironment(text, previousSet) {
  const n = normal(text);
  const matches = rules.environmentRules.filter(rule => rule.keywords.some(k => n.includes(normal(k))));
  if (!matches.length) return previousSet || rules.defaults.set;
  // Rule order is explicit priority. Prefer the highest-priority domain match, while avoiding
  // a needless return to a set already used immediately before it.
  const best = matches[0];
  return best.set;
}
function moodOf(text) {
  const n = normal(text);
  for (const mood of ['action','tension','sad','wonder','curious']) {
    if ((rules.moodRules[mood] || []).some(k => n.includes(normal(k)))) return mood;
  }
  return 'curious';
}
function choosePalette(setId, text) {
  const env = envs.get(setId);
  const n = normal(text);
  const palettes = env.palettes;
  if (/(night|midnight|dark|at night|tonight|ليل|منتصف الليل|ليلاً)/i.test(n)) {
    if (palettes.includes('interiorNight')) return 'interiorNight';
    if (palettes.includes('cityNight')) return 'cityNight';
    if (palettes.includes('night')) return 'night';
    if (palettes.includes('stadiumNight')) return 'stadiumNight';
    if (palettes.includes('rooftopNight')) return 'rooftopNight';
  }
  if (/(sunset|sunrise|golden hour|sunset|غروب|شروق)/i.test(n) && palettes.includes('golden')) return 'golden';
  return env.defaultPalette;
}
function chooseShot(text, index, changedLocation) {
  const n = normal(text);
  if (changedLocation) return 'establishing';
  if (rules.shotRules.closeUpKeywords.some(k => n.includes(normal(k)))) return 'close';
  if (rules.shotRules.wideKeywords.some(k => n.includes(normal(k)))) return 'wide';
  const coveragePattern = ['wide', 'medium', 'close', 'medium', 'insert', 'medium', 'wide', 'close'];
  return coveragePattern[index % coveragePattern.length] || rules.shotRules.defaultShot || 'medium';
}
function particlesOf(text, setId) {
  const n = normal(text);
  if (/(snow|blizzard|snowfall|ثلج|عاصفة ثلجية)/i.test(n)) return 'snow';
  if (/(rain|raining|storm|المطر|تمطر|عاصفة)/i.test(n)) return 'rain';
  if (/(fire|burning|flames|embers|حريق|نار|لهب)/i.test(n)) return 'embers';
  if (setId === 'fantasyWorld' || setId === 'spaceStation' || setId === 'spaceship') return 'stars';
  return undefined;
}
function titleFromText(text) {
  const explicit = value('--title');
  if (explicit) return explicit;
  const first = text.replace(/\s+/g, ' ').trim();
  return first.length > 72 ? `${first.slice(0, 69).trim()}…` : first;
}

let previousSet;
const shots = groups.map((group, i) => {
  const text = group.map(c => c.text).join(' ').replace(/\s+/g, ' ').trim();
  const set = chooseEnvironment(text, previousSet);
  const changed = i === 0 || set !== previousSet;
  const envPreset = envPresets.get(set);
  if (!envPreset) throw new Error(`No environment default/preset found for ${set}`);
  const mark = envPreset.defaultMark;
  const shot = {
    kind: '3d',
    id: `auto-${String(i + 1).padStart(3, '0')}`,
    vo: text,
    set,
    time: choosePalette(set, text),
    variant: (i * 7 + 3) % 97,
    actors: [{ id: 'hero', pos: mark, acting: { mode: 'auto', role: 'hero', intensity: 'natural' } }],
    camera: { shot: chooseShot(text, i, changed), move: 'auto', target: 'hero' },
    cut: changed ? 'cut' : 'flow',
  };
  const particles = particlesOf(text, set);
  if (particles) shot.fx = { particles, grade: moodOf(text) === 'tension' ? 'cool' : 'none' };
  previousSet = set;
  return shot;
});

const titleText = cues.map(c => c.text).join(' ');
const episode = {
  slug,
  title: titleFromText(titleText),
  fps: 60,
  voice: { id: 'original-user-supplied-master-audio' },
  music: [{ shot: 0, mood: 'curious', vol: 0.18 }],
  shots,
  production: {
    generatedBy: 'ODDCHASER deterministic auto-director',
    directorRulesVersion: rules.version,
    environmentRegistryVersion: library.version,
    subtitles: path.relative(ROOT, srtFile).replace(/\\/g, '/'),
    subtitleCueCount: cues.length,
    subtitleEndSeconds: Number(subtitleEnd.toFixed(3)),
    shotGrouping: 'subtitle-cue groups; exact subtitle wording preserved',
    humanReviewRequired: true,
  },
};
fs.mkdirSync(dir, { recursive: true });
const temp = `${episodeFile}.tmp`;
fs.writeFileSync(temp, JSON.stringify(episode, null, 2) + '\n');
JSON.parse(fs.readFileSync(temp, 'utf8'));
fs.renameSync(temp, episodeFile);
const summary = {
  status: 'AUTO_DIRECTOR_PLAN_CREATED', slug, title: episode.title,
  environmentsRegistered: envs.size, subtitleCues: cues.length, plannedShots: shots.length,
  uniqueEnvironmentsUsed: [...new Set(shots.map(s => s.set))],
  subtitlesDurationSeconds: Number(subtitleEnd.toFixed(3)),
  episodePath: path.relative(ROOT, episodeFile).replace(/\\/g, '/'),
  preservedMasterAudio: true, note: 'This is a first-pass deterministic visual plan, not a certified final edit.',
};
fs.writeFileSync(path.join(dir, 'auto-director-report.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
