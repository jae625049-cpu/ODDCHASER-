// Episode voice pipeline.
//   node tools/episode.mjs sections <slug>          split narration into Fish TTS sections → sections.json (+ prints the calls to make)
//   node tools/episode.mjs fetch <slug> s01=<url>…   download Fish audio, trim/level it → vo/sNN.wav
//   node tools/episode.mjs align <slug>             Whisper word timing → timing.json (every cut lands on its first word)
//   node tools/episode.mjs draft <slug>             estimated timing (180 wpm) for previewing before any voice exists
//   node tools/episode.mjs script <slug>            readable script.md (speakers, timestamps) to show the user before voicing
//   node tools/episode.mjs pace <slug>              re-level/re-pace downloaded sections without new Fish calls
// Files live in public/episodes/<slug>/.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const [cmd, slug, ...rest] = process.argv.slice(2);
if (!cmd || !slug) {
  console.error('usage: node tools/episode.mjs <sections|fetch|align|draft> <slug> [...]');
  process.exit(1);
}
const DIR = path.join(ROOT, 'public', 'episodes', slug);
const read = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const write = (f, o) => fs.writeFileSync(path.join(DIR, f), JSON.stringify(o, null, 1));
const ep = read('episode.json');
const FPS = ep.fps || 60;
const DEFAULT_DIRECTION = '[calm, warm storyteller, unhurried, relaxed pace, gentle pauses between sentences]'; // user found the old "energetic, quick pace" too hyper (2026-10-28)
// House voices (Fish, drama-3). Shots set `who`; episode.voices can add or override speakers.
export const HOUSE_VOICES = {
  narrator: '5c8dc6a69c0b4edfb32634db6384bf34', // Warm Storyteller (user's pick)
  male: '23c536451dd94b70b0d4ab0e8a630e1d', // "Teen": young friendly American male — boys, men (directions shift age/attitude)
  female: '933563129e564b19a115bedd57b7406a', // "Sarah" (Fish official): young natural female — girls, women
};
const MAX_CHARS = 1400;

/** Spoken words only: drop Fish [directions] and <tags>. */
const spoken = s => (s || '').replace(/\[[^\]]*\]/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const norm = s => s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').trim();
const toks = s => norm(spoken(s).replace(/-/g, ' ')).split(/\s+/).filter(Boolean);

function buildSections() {
  const sections = [];
  let cur = null, breakNext = false, lastWho = null;
  // Every speaker change starts a new single-speaker section by default: Fish's multi-speaker calls
  // come back slow (~135 wpm) and the 1.22× catch-up stretch sounds rushed. voice.mixSpeakers: true
  // restores the old one-call-per-section behaviour.
  const split = !ep.voice.mixSpeakers;
  ep.shots.forEach((shot, i) => {
    const text = spoken(shot.vo);
    if (!text) {
      breakNext = true;
      return;
    }
    const who = shot.who || 'narrator';
    if (split && who !== lastWho) breakNext = true;
    lastWho = who;
    if (!cur || breakNext || cur.chars + shot.vo.length > MAX_CHARS) {
      cur = { id: `s${String(sections.length + 1).padStart(2, '0')}`, shots: [], parts: [], chars: 0 };
      sections.push(cur);
      breakNext = false;
    }
    cur.shots.push(i);
    cur.parts.push({ who, text: shot.vo.trim() });
    cur.chars += shot.vo.length + 1;
    if (shot.hold > 0) breakNext = true;
  });
  const voices = { ...HOUSE_VOICES, narrator: ep.voice.id, ...(ep.voices || {}) };
  const direction = ep.voice.direction || DEFAULT_DIRECTION;
  return sections.map(s => {
    const whos = [...new Set(s.parts.map(p => p.who))];
    let text;
    if (whos.length === 1) {
      // the house direction is the narrator's; other speakers carry their own [direction]
      text = (s.parts[0].text.startsWith('[') || whos[0] !== 'narrator' ? '' : direction + ' ') + s.parts.map(p => p.text).join(' ');
    } else {
      // multi-speaker call: <|speaker:N|> turns, narrator keeps the house direction
      let last = null;
      text = s.parts.map(p => {
        const idx = whos.indexOf(p.who);
        const head = p.who !== last ? `<|speaker:${idx}|>` + (p.who === 'narrator' && !p.text.startsWith('[') ? direction + ' ' : '') : ' ';
        last = p.who;
        return head + p.text;
      }).join('');
    }
    return { id: s.id, shots: s.shots, voice_id: whos.length === 1 ? voices[whos[0]] : whos.map(w => voices[w]), model: ep.voice.model || 'drama-3', text, url: null, file: null };
  });
}

function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 30, ...opts });
  if (r.status !== 0) {
    console.error(r.stderr);
    process.exit(1);
  }
  return r;
}

async function download(url, out) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed ${res.status} ${url}`);
  fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
}

function processVoice(src, dst, tempoOverride) {
  const tempo = tempoOverride ?? ep.voice.tempo ?? 1.0;
  const maxPause = ep.voice.maxPause ?? 0.45;
  const af = [
    'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03',
    'areverse', 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06', 'areverse',
    `silenceremove=stop_periods=-1:stop_duration=${maxPause}:stop_threshold=-42dB:stop_silence=${maxPause}`,
    ...(tempo !== 1 ? [`atempo=${tempo}`] : []),
    'loudnorm=I=-16:TP=-1.5:LRA=9',
    'afade=t=in:d=0.01',
  ].join(',');
  sh('ffmpeg', ['-y', '-v', 'error', '-i', src, '-af', af, '-ar', '48000', '-ac', '1', dst]);
}

/** Keep narration pace consistent: measure the section, then time-stretch (pitch kept) toward targetWpm,
 *  both ways but only gently (voice.tempoRange, default ±10%: bigger stretches sound rushed or dragged).
 *  Short lines (< 12 words, e.g. "Dude.") are left as read. */
function pace(s) {
  const mp3 = path.join(DIR, 'vo', `${s.id}.mp3`), wav = path.join(DIR, 'vo', `${s.id}.wav`);
  processVoice(mp3, wav, 1.0);
  const words = toks(s.text).length;
  const wpm = words / (durOf(wav) / 60);
  const target = ep.voice.targetWpm ?? 175;
  const [lo, hi] = ep.voice.tempoRange ?? [0.9, 1.1];
  const tempo = ep.voice.tempo ?? (words < 12 ? 1 : Math.min(hi, Math.max(lo, target / wpm)));
  if (Math.abs(tempo - 1) > 0.005) processVoice(mp3, wav, tempo);
  s.tempo = +tempo.toFixed(3);
  console.log(`${s.id}: ${durOf(wav).toFixed(2)} s  (${wpm.toFixed(0)} wpm read → ×${tempo.toFixed(2)} → ${(wpm * tempo).toFixed(0)} wpm)`);
}

const durOf = f => parseFloat(sh('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', f]).stdout);

/** Whisper word timestamps for one wav, transcribed in < 25 s pieces split at pauses. */
async function transcribe(asr, wav) {
  const pcm = sh('ffmpeg', ['-v', 'error', '-i', wav, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], { encoding: 'buffer' }).stdout;
  const audio = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 4);
  const dur = audio.length / 16000;
  const sd = sh('ffmpeg', ['-v', 'info', '-i', wav, '-af', 'silencedetect=n=-40dB:d=0.15', '-f', 'null', '-']).stderr;
  const gaps = [...sd.matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)].map(m => (parseFloat(m[1]) + parseFloat(m[2])) / 2);
  const cuts = [0];
  while (dur - cuts[cuts.length - 1] > 20) {
    const c0 = cuts[cuts.length - 1];
    // prefer pieces of ≤ 20 s: Whisper's word timestamps get unreliable near its 30 s window
    const cand = gaps.filter(g => g > c0 + 6 && g < c0 + 20);
    const late = gaps.filter(g => g > c0 + 6 && g < c0 + 24);
    cuts.push(cand.length ? cand[cand.length - 1] : late.length ? late[late.length - 1] : c0 + 24);
  }
  cuts.push(dur);
  const words = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = Math.floor(cuts[i] * 16000), b = Math.floor(cuts[i + 1] * 16000);
    if (b - a < 1600) continue;
    const out = await asr(audio.slice(a, b), { return_timestamps: 'word' });
    for (const c of out.chunks) {
      const w = numbersToWords(norm(c.text.replace(/,(?=\d{3})/g, '')));
      if (w) words.push({ w, t0: cuts[i] + c.timestamp[0], t1: cuts[i] + (c.timestamp[1] ?? c.timestamp[0] + 0.3) });
    }
  }
  return { words, dur };
}

/** Whisper writes "365" / "10x" / "1,500"; the script usually spells them out. */
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function say(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + say(n % 100) : '');
  for (const [v, w] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) if (n >= v) return say(Math.floor(n / v)) + ' ' + w + (n % v ? ' ' + say(n % v) : '');
  return String(n);
}
function numbersToWords(s) {
  return s.replace(/\b(\d+)(x)?\b/g, (_, d, x) => (d.length > 12 ? d : say(parseInt(d, 10))) + (x ? ' times' : ''));
}

/** Edit-distance alignment of script words to heard words → time of every script word. */
function alignWords(scriptWords, heard, dur) {
  const hw0 = heard.flatMap(h => h.w.split(/\s+/).map(w => ({ ...h, w })));
  // Whisper splits compounds the script writes as one word ("dodge balls" → dodgeballs): merge them back,
  // or the whole stretch after them can slip out of alignment
  const sset = new Set(scriptWords), hw = [];
  for (let j = 0; j < hw0.length; j++) {
    const pair = j + 1 < hw0.length ? hw0[j].w + hw0[j + 1].w : '';
    if (pair && sset.has(pair) && !sset.has(hw0[j].w)) { hw.push({ ...hw0[j], w: pair }); j++; }
    else hw.push(hw0[j]);
  }
  const n = scriptWords.length, m = hw.length;
  const D = Array.from({ length: n + 1 }, () => new Float32Array(m + 1));
  for (let i = 0; i <= n; i++) D[i][0] = i;
  for (let j = 0; j <= m; j++) D[0][j] = j;
  const sub = (a, b) => (a === b ? 0 : a.slice(0, 3) === b.slice(0, 3) ? 0.4 : 1);
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    D[i][j] = Math.min(D[i - 1][j - 1] + sub(scriptWords[i - 1], hw[j - 1].w), D[i - 1][j] + 1, D[i][j - 1] + 1);
  const match = new Array(n).fill(-1);
  for (let i = n, j = m; i > 0 && j > 0;) {
    if (D[i][j] === D[i - 1][j - 1] + sub(scriptWords[i - 1], hw[j - 1].w)) { match[i - 1] = j - 1; i--; j--; }
    else if (D[i][j] === D[i - 1][j] + 1) i--;
    else j--;
  }
  const T = scriptWords.map((_, i) => (match[i] >= 0 ? hw[match[i]].t0 : null));
  for (let i = 0; i < n; i++) if (T[i] === null) {
    let a = i - 1; while (a >= 0 && T[a] === null) a--;
    let b = i + 1; while (b < n && T[b] === null) b++;
    const ta = a >= 0 ? T[a] : 0, tb = b < n ? T[b] : dur;
    T[i] = ta + ((tb - ta) * (i - a)) / (b - a);
  }
  return { T, unmatched: scriptWords.filter((_, i) => match[i] < 0) };
}

/** Lay shots and sections on the timeline. sectionDur[s] = audio length; shotOffset[i] = first-word time within its section. */
function layout(sections, sectionDur, shotOffset) {
  const LEAD = 0.12; // cut this much before the shot's first word
  const shots = ep.shots.map(() => ({ start: 0, dur: 0, section: null }));
  const secOf = {};
  sections.forEach((s, k) => s.shots.forEach(i => (secOf[i] = k)));
  const secStart = [];
  let cursor = 0.3;
  ep.shots.forEach((shot, i) => {
    const k = secOf[i];
    if (k === undefined) {
      shots[i] = { start: cursor, dur: shot.hold || 1.5, section: null };
      cursor += shots[i].dur;
      return;
    }
    const s = sections[k];
    const firstInSec = s.shots[0] === i;
    if (firstInSec) secStart[k] = cursor + 0.15;
    const start = firstInSec ? cursor : Math.max(shots[i - 1].start + 0.5, secStart[k] + shotOffset[i] - LEAD);
    shots[i] = { start, dur: 0, section: k };
    if (s.shots[s.shots.length - 1] === i) cursor = secStart[k] + sectionDur[k] + Math.max(shot.hold || 0, 0.3);
    else cursor = start;
  });
  // snap cuts to frame boundaries first, so start + dur of one shot is exactly the next start (no black frame)
  const snap = s => Math.round(s * FPS) / FPS;
  shots.forEach(s => (s.start = snap(s.start)));
  ep.shots.forEach((_, i) => {
    const next = i + 1 < shots.length ? shots[i + 1].start : snap(cursor + 0.4);
    shots[i].dur = +(next - shots[i].start).toFixed(4);
    shots[i].start = +shots[i].start.toFixed(4);
  });
  const total = +(shots[shots.length - 1].start + shots[shots.length - 1].dur).toFixed(3);
  return { fps: FPS, total, shots, sections: sections.map((s, k) => ({ file: `episodes/${slug}/vo/${s.id}.wav`, start: +(secStart[k] ?? 0).toFixed(3), dur: +sectionDur[k].toFixed(3) })) };
}

if (cmd === 'sections') {
  const secs = buildSections();
  const old = fs.existsSync(path.join(DIR, 'sections.json')) ? read('sections.json') : [];
  // keep downloaded audio for sections whose text didn't change
  secs.forEach(s => {
    const o = old.find(x => x.id === s.id && x.text === s.text);
    if (o) Object.assign(s, { url: o.url, file: o.file });
  });
  write('sections.json', secs);
  const bytes = secs.reduce((a, s) => a + Buffer.byteLength(s.text), 0);
  console.log(`${secs.length} sections, ${bytes} bytes (~${bytes} Fish credits), ${ep.shots.length} shots`);
  secs.forEach(s => console.log(`${s.id}  shots ${s.shots[0]}–${s.shots[s.shots.length - 1]}  ${Buffer.byteLength(s.text)} B  ${s.url ? 'HAS AUDIO' : 'needs TTS'}`));
} else if (cmd === 'fetch') {
  const secs = read('sections.json');
  fs.mkdirSync(path.join(DIR, 'vo'), { recursive: true });
  for (const arg of rest) {
    const [id, url] = arg.split(/=(.+)/);
    const s = secs.find(x => x.id === id);
    if (!s) throw new Error('unknown section ' + id);
    const mp3 = path.join(DIR, 'vo', `${id}.mp3`), wav = path.join(DIR, 'vo', `${id}.wav`);
    await download(url, mp3);
    Object.assign(s, { url, file: `vo/${id}.wav` });
    pace(s);
  }
  write('sections.json', secs);
} else if (cmd === 'pace') {
  // re-level and re-pace already-downloaded sections (no new Fish calls)
  const secs = read('sections.json');
  secs.filter(s => s.file && fs.existsSync(path.join(DIR, 'vo', `${s.id}.mp3`))).forEach(pace);
  write('sections.json', secs);
} else if (cmd === 'align') {
  const secs = read('sections.json');
  const missing = secs.filter(s => !s.file || !fs.existsSync(path.join(DIR, s.file)));
  if (missing.length) {
    console.error('sections without audio: ' + missing.map(s => s.id).join(' '));
    process.exit(1);
  }
  const { pipeline } = await import('@huggingface/transformers').catch(() => {
    console.error('The legacy "align" command needs @huggingface/transformers, which is no longer installed by default (it pulls native ML binaries into CI). Install it locally only when needed: npm i --no-save @huggingface/transformers');
    process.exit(1);
  });
  const asr = await pipeline('automatic-speech-recognition', 'Xenova/whisper-small.en', { dtype: 'fp32' });
  const sectionDur = [], shotOffset = {}, allWords = [];
  for (const [k, s] of secs.entries()) {
    const wav = path.join(DIR, s.file);
    const { words, dur } = await transcribe(asr, wav);
    sectionDur[k] = durOf(wav);
    const sw = [], owner = [];
    s.shots.forEach(i => toks(ep.shots[i].vo).forEach(w => { sw.push(w); owner.push(i); }));
    const { T, unmatched } = alignWords(sw, words, dur);
    s.shots.forEach(i => (shotOffset[i] = T[owner.indexOf(i)]));
    allWords.push({ section: s.id, words: sw.map((w, j) => ({ w, t: +T[j].toFixed(3), shot: owner[j] })) });
    console.log(`${s.id}: ${sectionDur[k].toFixed(2)} s, ${sw.length} words` + (unmatched.length ? `, unmatched: ${unmatched.slice(0, 12).join(' ')}` : ''));
  }
  const timing = layout(secs, sectionDur, shotOffset);
  attachWords(timing, secs, allWords.map(x => x.words));
  write('timing.json', timing);
  write('words.json', allWords);
  report(timing);
} else if (cmd === 'draft') {
  const secs = buildSections();
  const WPS = 3.0;
  const sectionDur = secs.map(s => s.shots.reduce((a, i) => a + toks(ep.shots[i].vo).length / WPS + 0.15, 0));
  const shotOffset = {};
  secs.forEach(s => {
    let acc = 0;
    s.shots.forEach(i => { shotOffset[i] = acc; acc += toks(ep.shots[i].vo).length / WPS + 0.15; });
  });
  const timing = layout(secs, sectionDur, shotOffset);
  timing.draft = true;
  attachWords(timing, secs, secs.map(sec => {
    const out = [];
    sec.shots.forEach(i => { let acc = shotOffset[i]; toks(ep.shots[i].vo).forEach(w => { out.push({ w, t: acc, shot: i }); acc += 1 / WPS; }); });
    return out;
  }));
  write('timing.json', timing);
  report(timing);
} else if (cmd === 'script') {
  // readable script for review: one line per shot, speaker names from the cast, times from timing.json
  const tm = fs.existsSync(path.join(DIR, 'timing.json')) ? read('timing.json') : null;
  const castNames = { ...(ep.cast || {}) };
  const out = [`# ${ep.title}`, '', tm ? `${tm.draft ? 'Draft timing' : 'Voiced timing'}: ${Math.floor(tm.total / 60)}:${String(Math.round(tm.total % 60)).padStart(2, '0')}` : '', ''];
  ep.shots.forEach((shot, i) => {
    if (!shot.vo) return;
    const talker = (shot.actors || []).find(a => a.talk);
    const name = shot.who ? (talker ? (castNames[talker.id]?.name || talker.id) : shot.who).toUpperCase() : talker?.id === 'hero' ? 'YOU' : null;
    const line = shot.vo.replace(new RegExp('^' + (ep.voice.direction || DEFAULT_DIRECTION).replace(/[[\]()]/g, '\\$&') + '\\s*'), '').replace(/\[([^\]]*)\]/g, '*[$1]*').trim();
    const ts = tm ? `\`${Math.floor(tm.shots[i].start / 60)}:${String(Math.floor(tm.shots[i].start % 60)).padStart(2, '0')}\` ` : '';
    out.push(name ? `${ts}> **${name}:** ${line}` : `${ts}${line}`, '');
  });
  fs.writeFileSync(path.join(DIR, 'script.md'), out.join('\n'));
  console.log(`script.md: ${ep.shots.filter(s => s.vo).length} lines`);
} else {
  console.error('unknown command ' + cmd);
  process.exit(1);
}

/** Per-shot word list [word, seconds-into-shot] so specs can cue effects on words ("@blink#2+0.1"). */
function attachWords(timing, secs, wordsPerSection) {
  secs.forEach((sec, k) => {
    const s0 = timing.sections[k].start;
    for (const w of wordsPerSection[k]) {
      const sh = timing.shots[w.shot];
      (sh.words ||= []).push([w.w, +(s0 + w.t - sh.start).toFixed(3)]);
    }
  });
}

function report(timing) {
  const short = timing.shots.map((s, i) => [i, s.dur]).filter(([, d]) => d < 0.8);
  console.log(`total ${timing.total.toFixed(1)} s (${(timing.total / 60).toFixed(2)} min), ${timing.shots.length} shots, avg ${(timing.total / timing.shots.length).toFixed(2)} s/shot`);
  if (short.length) console.log('very short shots (merge or extend): ' + short.map(([i, d]) => `#${i} ${d}s`).join(', '));
}
