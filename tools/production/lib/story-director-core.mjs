// ODDCHASER Story Director v2 — deterministic, zero-cost script/SRT → shot-plan engine (pure functions, no I/O).
//
// What it IS: a weighted-lexicon + dynamic-programming planner with entity tracking, emotion curves, coverage
// grammar and registry-checked output. What it is NOT: language understanding. It cannot resolve irony, metaphor,
// negation ("she did NOT run") or implied locations. Every uncertain decision is written to the report with the
// evidence used so a human reviewer can overrule it. It never calls a network service.
//
// All IDs it emits (set, mark, pose, face, cast, prop, sfx, grade, particles) are checked against the RUNTIME
// registry snapshot (src/episode/director-registry.ts), never against documentation.

const TOKEN_RE = /[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)?/gu;
export const tokenise = text => (text.normalize('NFKC').toLowerCase().replace(/[’]/g, "'").match(TOKEN_RE) || []);
const norm = s => s.normalize('NFKC').toLocaleLowerCase().replace(/[’‘]/g, "'");
const hashStr = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');');
const QUOTED_SPEAKER_ALIASES = {
  mom: /\b(?:mom|mother|mum)\b/i,
  dad: /\b(?:dad|father)\b/i,
  teacher: /\b(?:teacher|boss|manager|supervisor|principal)\b/i,
  merchant: /\b(?:merchant|cashier|shopkeeper|vendor|seller)\b/i,
  scientist: /\b(?:scientist|researcher|professor|doctor)\b/i,
  kid: /\b(?:kid|child|boy|girl)\b/i,
  rival: /\b(?:rival|opponent|client|voss)\b/i,
  customer: /\b(?:customer|client|buyer|shopper)\b/i,
};
const QUOTED_SPEECH_VERB = /\b(?:say|says|said|saying|tell|tells|told|ask|asks|asked|reply|replies|replied|shout|shouts|shouted|whisper|whispers|whispered|announce|announces|announced|call|calls|called|cry|cries|cried)\b/i;

function isAttributedQuotedSpeaker(text, castId) {
  const value = String(text || '');
  const quoteAt = value.search(/["“]/);
  if (quoteAt < 0) return false;
  const alias = QUOTED_SPEAKER_ALIASES[castId];
  if (!alias) return false;

  // Speaker-first: "My dad said, '...'" or "The teacher asked, '...'"
  const prefix = value.slice(0, quoteAt);
  const beforeQuote = alias.exec(prefix);
  if (beforeQuote) {
    const afterName = prefix.slice(beforeQuote.index + beforeQuote[0].length);
    if (QUOTED_SPEECH_VERB.test(afterName) || /:\s*$/.test(afterName)) return true;
  }

  // Quote-first: "'...,' Dad replied." Do not confuse "I told my dad, '...'"
  // with Dad being the speaker: the speech verb must follow the actor's name.
  const suffix = value.slice(quoteAt + 1);
  const afterQuoteName = alias.exec(suffix);
  if (!afterQuoteName) return false;
  const afterName = suffix.slice(afterQuoteName.index + afterQuoteName[0].length, afterQuoteName.index + afterQuoteName[0].length + 96);
  return QUOTED_SPEECH_VERB.test(afterName);
}



/** Word-boundary match for Latin keywords, substring match for other scripts. Returns hit count. */
export function countHits(text, keyword) {
  const t = norm(text), k = norm(keyword);
  if (/^[a-z0-9' $€£%-]+$/.test(k)) {
    if (/^[$€£%]$/.test(k)) return t.split(k).length - 1;
    const re = new RegExp(`(?<![a-z0-9'])${escapeRe(k)}(?:s|es|ed|ing)?(?![a-z0-9'])`, 'g');
    return (t.match(re) || []).length;
  }
  return t.split(k).length - 1;
}
const scoreKeywords = (text, keywords) => keywords.reduce((s, k) => { const n = countHits(text, k); return s + (n ? (1 + 0.5 * (k.trim().split(/\s+/).length - 1)) * Math.min(n, 2) : 0); }, 0);
const matchedKeywords = (text, keywords) => keywords.filter(k => countHits(text, k) > 0);

// ------------------------------------------------------------------------------------------------ SRT → beats
const timeRe = /^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/;
const T = (h, m, s, ms) => Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;
const decode = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
export function parseSrt(raw) {
  const rows = []; let prev = -1;
  for (const block of raw.replace(/^﻿/, '').replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = block.trim().split('\n');
    const ti = lines.findIndex(l => timeRe.test(l.trim()));
    if (ti < 0) continue;
    const m = timeRe.exec(lines[ti].trim());
    const start = T(m[1], m[2], m[3], m[4]), end = T(m[5], m[6], m[7], m[8]);
    const text = decode(lines.slice(ti + 1).join(' ').replace(/<[^>]*>/g, '').replace(/\{\\an\d+\}/g, '').replace(/\s+/g, ' ').trim());
    if (start < prev || end <= start) throw new Error(`SRT timestamps invalid or out of order near cue ${rows.length + 1}`);
    if (text) rows.push({ start, end, text });
    prev = start;
  }
  if (!rows.length) throw new Error('No readable subtitle cues were found.');
  return rows;
}

/** Group cues into beats. Sentence-aware; never reorders or rewrites words. */
export function groupBeats(cues) {
  const out = []; let g = [];
  const flush = () => { if (g.length) out.push(g); g = []; };
  for (const c of cues) {
    if (!g.length) { g.push(c); continue; }
    const first = g[0], last = g[g.length - 1];
    const span = c.end - first.start, gap = c.start - last.end;
    const sentenceEnd = /[.!?؟…]["'”’)]?$/.test(last.text);
    if (gap > 0.72 || span > 5.2 || (sentenceEnd && span >= 2.2)) flush();
    g.push(c);
    if (c.end - g[0].start >= 4.5) flush();
  }
  flush();
  return out.map((group, index) => ({ index, start: group[0].start, end: group[group.length - 1].end, text: group.map(c => c.text).join(' ').replace(/\s+/g, ' ').trim() }));
}

// ------------------------------------------------------------------------------------------------ scene planning
/**
 * Viterbi segmentation of beats into scenes. emission = weighted keyword evidence (this beat + 50% of the previous
 * beat, so a location stays "in context" for a sentence after it was named); switching sets costs `switchPenalty`.
 * This removes the V4 behaviour of changing set for every beat that contains a different keyword.
 */
function hasExplicitLocationTransition(text, keywords) {
  const t = norm(text);
  const locative = /^\s*(?:(?:then|later|next|meanwhile|suddenly|now)\s+)?(?:at|in|inside|outside|within|near|across|through|into|onto|back in|back at|back to|في|داخل|خارج|عند|إلى)\s+(?:(?:the|a|an)\s+)?(?:[\p{L}\p{N}'-]+\s+){0,3}$/u;
  const arrival = /(?:arriv\w*\s+(?:in|at)|enter\w*|walk\w* into|step\w* into|move\w* to|shift\w* to|return\w* to|back to|leave\w*|left|travel\w* to|drive\w* to|fly\w* to|board\w*|land\w* at|head\w* to|the scene (?:moves|shifts|returns) to|the action shifts to|the camera reveals)\s+(?:(?:the|a|an)\s+)?(?:[\p{L}\p{N}'-]+\s+){0,4}$/u;
  const subjectVenue = /^\s*(?:(?:then|next|meanwhile|suddenly)\s+)?(?:a|an|the)\s+(?:[\p{L}\p{N}'-]+\s+){0,3}$/u;
  const venueAction = /^\s+(?:opens?|fills?|gathers?|waits?|prepare\w*|provides?|launch\w*|hosts?|stands?|sits?|appears?|bustles?|welcomes?|lights up|is full|are waiting|is bustling|comes alive)\b/i;
  for (const keyword of [...keywords].sort((a,b)=>b.length-a.length)) {
    const k = norm(keyword);
    if (!k) continue;
    let from = 0, at;
    while ((at = t.indexOf(k, from)) >= 0) {
      const prefix = t.slice(Math.max(0, at - 100), at);
      const suffix = t.slice(at + k.length);
      if (locative.test(prefix) || arrival.test(prefix) || (subjectVenue.test(prefix) && venueAction.test(suffix))) return true;
      from = at + k.length;
    }
  }
  return false;
}

/**
 * Scene selection uses Viterbi for global context, then a continuity guard:
 * the set can change only when the destination has direct location evidence and
 * a narrative transition cue (or unusually strong, unambiguous evidence).
 * Topic mentions such as "bank account" or "market value" do not teleport the scene.
 */
export function planScenes(beats, rules, registry, opts = {}) {
  if (!beats.length) return [];
  const switchPenalty = opts.switchPenalty ?? 1.8;
  const rulesBySet = new Map();
  for (const r of rules.environmentRules) {
    if (!registry.sets[r.set]) continue;
    if (!rulesBySet.has(r.set)) rulesBySet.set(r.set, []);
    rulesBySet.get(r.set).push(...r.keywords);
  }
  const fallbackSet = registry.sets[rules.defaults.set] ? rules.defaults.set : [...rulesBySet.keys()][0];
  const sets = [...new Set([fallbackSet, ...rulesBySet.keys()])];
  const evidence = beats.map((b, i) => sets.map(s => {
    const kws = rulesBySet.get(s) || [];
    const own = scoreKeywords(b.text, kws);
    const ctx = i > 0 ? scoreKeywords(beats[i - 1].text, kws) * 0.55 + (i > 1 ? scoreKeywords(beats[i - 2].text, kws) * 0.2 : 0) : 0;
    return { own, ctx, score: own + ctx + (s === fallbackSet ? 0.15 : 0), hits: matchedKeywords(b.text, kws) };
  }));
  const N = beats.length, S = sets.length;
  const best = Array.from({ length: N }, () => new Array(S).fill(-Infinity));
  const back = Array.from({ length: N }, () => new Array(S).fill(0));
  for (let s = 0; s < S; s++) best[0][s] = evidence[0][s].score;
  for (let i = 1; i < N; i++) for (let s = 0; s < S; s++) {
    let bp = 0, bv = -Infinity;
    for (let p = 0; p < S; p++) {
      const v = best[i - 1][p] - (p === s ? 0 : switchPenalty);
      if (v > bv + 1e-9) { bv = v; bp = p; }
    }
    best[i][s] = bv + evidence[i][s].score;
    back[i][s] = bp;
  }
  let cur = best[N - 1].reduce((bi, v, i, a) => (v > a[bi] + 1e-9 ? i : bi), 0);
  const path = new Array(N);
  for (let i = N - 1; i >= 0; i--) { path[i] = cur; cur = back[i][cur]; }

  // Hysteresis: inspect every destination against this beat's direct evidence. Viterbi smooths
  // the global plan, but must not veto a clear, explicitly narrated physical move.
  let active = sets[path[0]];
  return beats.map((b, i) => {
    if (i > 0) {
      const directCandidates = sets.map((set, idx) => ({ set, idx, score: evidence[i][idx].own }))
        .filter(x => x.set !== active && x.score >= 0.85
          && hasExplicitLocationTransition(b.text, rulesBySet.get(x.set) || []))
        .sort((x, y) => y.score - x.score || x.set.localeCompare(y.set));
      if (directCandidates.length) active = directCandidates[0].set;
      else {
        const proposed = sets[path[i]];
        if (proposed !== active) {
          const next = evidence[i][sets.indexOf(proposed)];
          const here = evidence[i][sets.indexOf(active)];
          if (next.own >= 3.25 && next.own >= here.own + 1.5) active = proposed;
        }
      }
    }
    const e = evidence[i][sets.indexOf(active)];
    const own = e.own + e.ctx;
    return { set: active, evidence: e.hits, confidence: own >= 2 ? 'high' : own > 0 ? 'medium' : 'inherited' };
  });
}

// ------------------------------------------------------------------------------------------------ analysis helpers
function numberOf(token, words) {
  if (/^\d+(?:[.,]\d+)*$/.test(token)) return Number(token.replace(/,/g, ''));
  return words[token];
}
/** Quantity extraction: "$12", "twelve dollars", "one billion dollars", "43 minutes", "20 percent". */
function parseNumberPhrase(tokens, start, lex) {
  const words = { ...lex.numberWords, fifteen:15, sixteen:16, seventeen:17, eighteen:18, nineteen:19 };
  const scales = { thousand:1e3, million:1e6, billion:1e9 };
  let i = start, total = 0, current = 0, sign = 1, saw = false, scaleCount = 0, decimalMode = false, decimalDigits = '';
  if (['minus','negative'].includes(tokens[i])) { sign = -1; i++; }
  while (i < tokens.length) {
    const token = tokens[i];
    if (token === 'and') { i++; continue; }
    if (token === 'point' || token === 'dot') { if (!saw || decimalMode) break; decimalMode = true; i++; continue; }
    if (decimalMode) {
      const digit = /^\d$/.test(token) ? token : Object.entries(words).find(([w,n]) => w === token && n >= 0 && n <= 9)?.[1];
      if (digit !== undefined) {
        decimalDigits += String(digit);
        i++;
        saw = true;
        continue;
      }
      current += Number('0.' + decimalDigits);
      decimalDigits = '';
      decimalMode = false;
      // Reprocess this token as a scale or unit, e.g. "point nine billion dollars".
    }
    if (/^\d+(?:\.\d+)?$/.test(token)) { current += Number(token); saw = true; i++; continue; }
    const n = words[token];
    if (n !== undefined) {
      if (n === 100) current = (current || 1) * 100;
      else current += n;
      saw = true; i++; continue;
    }
    const scale = scales[token];
    if (scale) { total += (current || 1) * scale; current = 0; scaleCount++; i++; continue; }
    break;
  }
  if (!saw) return null;
  if (decimalDigits) current += Number('0.' + decimalDigits);
  return { value: sign * (total + current), next: i, scaleCount, compactScale: scaleCount === 1 && current === 0 };
}

/** Quantity extraction supports currency symbols, compound number words, scale words and negative values. */
export function extractQuantity(text, lex) {
  const t = norm(text);
  const money = /([$€£])\s?(\d[\d,.]*)\s?(thousand|million|billion|k|m|b)?/i.exec(t);
  if (money) {
    const before = t.slice(Math.max(0, money.index - 16), money.index);
    const negative = /(?:minus|negative|-)\s*$/.test(before);
    const mult = { thousand:'K', k:'K', million:'M', m:'M', billion:'B', b:'B' }[money[3]] || '';
    return { kind:'money', value:`${money[1]}${negative ? '-' : ''}${money[2]}${mult}`, label:'AMOUNT' };
  }
  const toks = tokenise(text);
  const scales = { thousand:'K', million:'M', billion:'B' };
  for (let i = 0; i < toks.length; i++) {
    const parsed = parseNumberPhrase(toks, i, lex);
    if (!parsed) continue;
    const unit = toks[parsed.next];
    const isMoney = lex.units.money.includes(unit) || Boolean(parsed.scaleCount && ['dollar','dollars','usd','euro','euros','pounds','cent','cents'].includes(unit));
    if (isMoney) {
      const suffix = parsed.compactScale ? (scales[toks[parsed.next - 1]] || '') : '';
      const value = parsed.compactScale
        ? `$${parsed.value / (suffix === 'K' ? 1e3 : suffix === 'M' ? 1e6 : suffix === 'B' ? 1e9 : 1)}${suffix}`
        : `$${parsed.value}`;
      return { kind:'money', value, label:'AMOUNT' };
    }
    if (lex.units.time.includes(unit)) return { kind:'time', value:`${parsed.value} ${unit.toUpperCase()}`, label:'TIME' };
    if (lex.units.ratio.includes(unit)) return { kind:'ratio', value:`${parsed.value}%`, label:'RATE' };
  }
  return undefined;
}

function chooseMood(text, lex, previous) {
  let best, bestScore = 0, second = 0;
  for (const [mood, def] of Object.entries(lex.moods)) {
    if (!def.words.length) continue;
    const s = scoreKeywords(text, def.words) + (/[!]/.test(text) && (mood === 'shock' || mood === 'anger') ? 0.6 : 0) + (/\?/.test(text) && mood === 'confusion' ? 0.6 : 0);
    if (s > bestScore) { second = bestScore; bestScore = s; best = mood; } else if (s > second) second = s;
  }
  if (best && bestScore >= 1) return { mood: best, intensity: bestScore >= 3 ? 3 : bestScore >= 2 ? 2 : 1, evidence: matchedKeywords(text, lex.moods[best].words), margin: bestScore - second };
  // no evidence: relax toward calm but keep a little of the previous mood so emotion does not flicker
  if (previous && previous.mood !== 'calm' && previous.intensity > 1) return { mood: previous.mood, intensity: previous.intensity - 1, evidence: [], margin: 0, inherited: true };
  return { mood: 'calm', intensity: 1, evidence: [], margin: 0 };
}

function emotionalWord(text, def) {
  const toks = tokenise(text);
  const kws = (def?.words || []).flatMap(k => tokenise(k).length === 1 ? [tokenise(k)[0]] : [tokenise(k)[0]]);
  const idx = toks.findIndex(t => kws.includes(t));
  return idx >= 0 ? { toks, idx } : { toks, idx: -1 };
}
/** "@word" or "@word#n" cue for token index `i` (n counts earlier identical tokens, matching src/episode/cue.ts). */
function cueFor(toks, i) {
  const w = toks[i]; let n = 0;
  for (let k = 0; k <= i; k++) if (toks[k] === w) n++;
  return n > 1 ? `@${w}#${n}` : `@${w}`;
}

// ------------------------------------------------------------------------------------------------ main
function detectStopTimeStory(cues) {
  const full = cues.map(c => c.text).join(' ').toLowerCase();
  const describesStop = /\bstop\s+time\b|\btime\s+(?:stops|stopped|freezes)\b/.test(full);
  const urban = /\b(city|cars?|street|pedestrians?|rain)\b/.test(full);
  if (!describesStop || !urban) return null;
  const locate = (re, fallback) => {
    const cue = cues.find(c => re.test(c.text));
    if (!cue) return fallback;
    const match = re.exec(cue.text);
    const fraction = match ? Math.max(0.05, Math.min(0.95, match.index / Math.max(1, cue.text.length))) : 0.5;
    return cue.start + (cue.end - cue.start) * fraction;
  };
  const freezeAt = locate(/\bfreezes\b|\bthe city stops\b|\btime stops\b/, cues[0]?.end ?? 0);
  const resumeAt = locate(/\bstarting again\b|\bstarts again\b|\btime resumes\b/, cues[cues.length - 1]?.start ?? freezeAt + 8);
  return resumeAt > freezeAt ? { freezeAt, resumeAt } : null;
}

export function directStory({ cues, registry, library, presets, rules, lexicon, options = {} }) {
  if (!Array.isArray(cues) || !cues.length) throw new Error('Story Director requires at least one readable narration cue.');
  const beats = groupBeats(cues);
  const timeStop = detectStopTimeStory(cues);
  const plannedScenes = planScenes(beats, rules, registry, options);
  // Keep a time-stop narrative on one continuous urban set instead of bouncing to a weak keyword fallback.
  const scenes = timeStop && registry.sets.city
    ? plannedScenes.map(s => ({ ...s, set: 'city', confidence: 'high', evidence: [...new Set([...(s.evidence || []), 'time-stop urban sequence'])] }))
    : plannedScenes;
  const presetOf = new Map(presets.environments.map(e => [e.id, e]));
  const envOf = new Map(library.environments.map(e => [e.id, e]));
  const castOK = id => registry.cast.includes(id);
  const poseOK = id => registry.poses.includes(id);
  const faceOK = id => registry.faces.includes(id);
  const propOK = id => registry.props.includes(id);
  const sfxOK = id => registry.sfx.includes(id);

  const shots = [], notes = [];
  let stopTimeHeroPos = null; // carry protagonist blocking across cuts in a continuous time-stop sequence
  const lastMention = {}; // cast id → beat index
  let prevMood, prevSize, prevMove, prevPose, sceneStartIdx = 0, sinceXclose = 99, sinceStat = 99, sinceSfx = 99, seated = null;
  const sizeCounts = {};

  beats.forEach((beat, i) => {
    const plan = scenes[i];
    const setId = plan.set, set = registry.sets[setId];
    const changed = i === 0 || scenes[i - 1].set !== setId;
    if (changed) { sceneStartIdx = i; seated = null; prevSize = undefined; }
    const inSceneIdx = i - sceneStartIdx;
    let sceneLen = 1; while (i - inSceneIdx + sceneLen < beats.length && scenes[i - inSceneIdx + sceneLen].set === setId) sceneLen++;
    const text = beat.text, dur = Math.max(0.5, beat.end - beat.start);
    const seed = hashStr(`${setId}|${i}|${text}`);
    const mood = chooseMood(text, lexicon, prevMood); prevMood = mood;
    const moodDef = lexicon.moods[mood.mood];

    // ---- characters present: hero + recently mentioned supporting cast (max 2), staged at distinct marks
    for (const [castId, words] of Object.entries(lexicon.characters)) if (castOK(castId) && scoreKeywords(text, words) > 0) lastMention[castId] = i;
    const present = Object.entries(lastMention).filter(([, at]) => i - at <= 3 && at >= sceneStartIdx).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 2).map(([id]) => id);
    const preset = presetOf.get(setId);
    const markNames = Object.keys(set.marks);
    const furnitureZones = Object.values(set.furniture || {}).filter(f => ['chair','sofa','aircraft-seat','bed','table'].includes(f.kind) && Array.isArray(f.center) && Array.isArray(f.halfExtents));
    const isClearStandingPoint = point => Array.isArray(point) && point.length === 3
      && point.every(Number.isFinite)
      && !furnitureZones.some(f => Math.abs(point[0] - f.center[0]) < f.halfExtents[0] + 0.18
        && Math.abs(point[2] - f.center[2]) < f.halfExtents[2] + 0.18)
      && (!set.room || (point[0] >= set.room.min[0] + 0.25 && point[0] <= set.room.max[0] - 0.25
        && point[2] >= set.room.min[2] + 0.25 && point[2] <= set.room.max[2] - 0.25));
    const safeMarks = markNames.filter(m => isClearStandingPoint(set.marks[m]));
    const preferredHeroMark = preset?.defaultMark && set.marks[preset.defaultMark] ? preset.defaultMark : markNames[0];
    const heroMark = isClearStandingPoint(set.marks[preferredHeroMark])
      ? preferredHeroMark
      : safeMarks.sort((a, b) => {
        const pa = set.marks[a], pb = set.marks[b], target = set.marks[preferredHeroMark];
        return Math.hypot(pa[0]-target[0], pa[2]-target[2]) - Math.hypot(pb[0]-target[0], pb[2]-target[2]) || a.localeCompare(b);
      })[0] || preferredHeroMark;
    const hp = set.marks[heroMark];
    const spare = safeMarks.filter(m => m !== heroMark).map(m => ({ m, d: Math.hypot(set.marks[m][0] - hp[0], set.marks[m][2] - hp[2]) }))
      .filter(x => x.d >= 1.2)
      .sort((a, b) => Math.abs(a.d - 2.4) - Math.abs(b.d - 2.4) || a.m.localeCompare(b.m));
    const actors = [];
    const hero = { id: 'hero', pos: timeStop && setId === 'city' && stopTimeHeroPos ? stopTimeHeroPos : heroMark };

    // seated staging only where the runtime set really has seating furniture, and only when the script says so
    const seatFurn = Object.entries(set.furniture || {}).find(([, f]) => ['sofa', 'chair', 'aircraft-seat'].includes(f.kind) && f.exit);
    const sitWords = scoreKeywords(text, ['sat', 'sitting', 'seated', 'sofa', 'couch', 'seat', 'sit down', 'fastened', 'buckled']);
    const standWords = scoreKeywords(text, ['stood', 'stand up', 'walked', 'ran', 'rushed', 'left', 'stepped', 'burst']);
    if (seatFurn && sitWords > 0 && !seated) seated = seatFurn[0];
    if (standWords > 0) seated = null;
    if (seated) {
      const f = set.furniture[seated];
      hero.pos = [Number(f.center[0].toFixed(3)), 0, Number(f.center[2].toFixed(3))];
      hero.support = { furnitureId: seated, kind: f.kind, seatHeight: f.seatHeight, exit: f.exit, pose: 'sit' };
    }

    // ---- hero acting: base pose/face from mood, second key at the emotional word, third key late in long beats
    const heroPoses = moodDef.poses.filter(poseOK), heroFace = faceOK(moodDef.face) ? moodDef.face : 'neutral';
    const seatedPoseFor = { sad: 'sitSlump', defeated: 'sitSlump', thinking: 'sitThink', focus: 'sitThink', armsCrossed: 'sitThink' };
    const asSeated = p => (seated ? (seatedPoseFor[p] || 'sit') : p);
    let basePose = heroPoses.length ? heroPoses[(seed >>> 3) % heroPoses.length] : 'stand';
    if (basePose === prevPose && heroPoses.length > 1) basePose = heroPoses[(heroPoses.indexOf(basePose) + 1) % heroPoses.length];
    prevPose = basePose;
    hero.pose = asSeated(mood.mood === 'calm' ? 'relaxed' : basePose); hero.face = heroFace;
    const toks = tokenise(text);
    const ew = emotionalWord(text, moodDef);
    if (toks.length >= 4) {
      const at = ew.idx >= 0 ? ew.idx : Math.floor(toks.length * 0.55);
      const peakPose = heroPoses[(heroPoses.indexOf(basePose) + 1) % Math.max(1, heroPoses.length)] || basePose;
      if (mood.mood !== 'calm' || at > 0) {
        hero.poses = [{ t: cueFor(toks, at), pose: asSeated(peakPose), blend: 0.6 }];
        hero.faces = [{ t: cueFor(toks, at), face: heroFace, blend: 0.45 }, ...(dur > 3.4 ? [{ t: cueFor(toks, Math.min(toks.length - 1, Math.floor(toks.length * 0.8))), face: mood.mood === 'tension' ? 'determined' : 'neutral', blend: 0.9 }] : [])];
        if (mood.mood === 'calm') hero.faces = [{ t: cueFor(toks, at), face: 'smile', blend: 0.9 }];
        hero.face = mood.mood === 'calm' ? 'neutral' : heroFace;
      }
    }
    // props held in hand (registry-checked); a pose that needs the prop is applied only when standing
    let heldProp;
    for (const p of lexicon.props) if (propOK(p.type) && scoreKeywords(text, p.keywords) > 0) { heldProp = p; break; }
    if (heldProp) { hero.hold = { R: heldProp.hold }; if (!seated && heldProp.pose && poseOK(heldProp.pose)) hero.pose = heldProp.pose; }
    hero.look = undefined;
    if (timeStop && setId === 'city') {
      const walkIdx = toks.findIndex(w => ['step', 'stepped', 'walk', 'walked'].includes(w));
      if (walkIdx >= 0) {
        const laterIdx = toks.findIndex((w, idx) => idx > walkIdx && ['strangers', 'people'].includes(w));
        hero.path = [
          { t: 0, pos: hero.pos },
          { t: cueFor(toks, walkIdx), pos: `${heroMark}+0,0,1.8`, gait: 'walk' },
          ...(laterIdx > walkIdx ? [{ t: cueFor(toks, laterIdx), pos: `${heroMark}+1.25,0,3.6`, gait: 'walk' }] : []),
        ];
        stopTimeHeroPos = hero.path[hero.path.length - 1].pos;
      }
      const reachIdx = toks.findIndex(w => ['reach', 'touch'].includes(w));
      if (reachIdx >= 0) {
        hero.poses = [...(hero.poses || []), { t: cueFor(toks, reachIdx), pose: 'reach', blend: 0.7 }];
        hero.faces = [...(hero.faces || []), { t: cueFor(toks, reachIdx), face: 'awe', blend: 0.55 }];
      }
      const soundIdx = toks.findIndex(w => w === 'sound' || w === 'hear');
      const behindIdx = toks.findIndex(w => w === 'behind');
      if (soundIdx >= 0 || behindIdx >= 0) {
        const turnIdx = behindIdx >= 0 ? behindIdx : soundIdx;
        hero.path = [
          { t: 0, pos: hero.pos, rot: 0 },
          { t: cueFor(toks, turnIdx), pos: hero.pos, rot: 145 },
        ];
        hero.poses = [...(hero.poses || []), { t: cueFor(toks, turnIdx), pose: 'thinking', blend: 0.6 }];
        hero.faces = [...(hero.faces || []), { t: cueFor(toks, turnIdx), face: 'surprised', blend: 0.45 }];
      }
      if (/but you can still move/i.test(text)) { hero.pose = 'determined'; hero.face = 'surprised'; }
    }
    actors.push(hero);

    const occupiedActorPoints = [hp];
    const fallbackOffsets = [[2.0,0,0],[-2.0,0,0],[0,0,2.0],[0,0,-2.0],[2.0,0,1.8],[-2.0,0,1.8],[2.0,0,-1.8],[-2.0,0,-1.8],[3.2,0,0],[-3.2,0,0]];
    present.forEach((castId, k) => {
      const spot = spare.find(candidate => {
        const p = set.marks[candidate.m];
        return occupiedActorPoints.every(other => Math.hypot(p[0]-other[0], p[2]-other[2]) >= 1.2);
      });
      let sidePoint = spot ? set.marks[spot.m] : undefined;
      if (!sidePoint) {
        sidePoint = fallbackOffsets.map(([dx,dy,dz]) => [hp[0]+dx, hp[1]+dy, hp[2]+dz])
          .find(point => isClearStandingPoint(point) && occupiedActorPoints.every(other => Math.hypot(point[0]-other[0], point[2]-other[2]) >= 1.2));
      }
      if (!sidePoint) sidePoint = [hp[0] + (k + 1) * 1.5, hp[1], hp[2]];
      occupiedActorPoints.push(sidePoint);
      const a = { id: castId, pos: spot ? spot.m : sidePoint, look: 'hero', acting: { mode: 'auto', role: ({ mom: 'parent', dad: 'parent', scientist: 'medical', kid: 'patient-child' })[castId] || 'bystander', intensity: 'natural' } };
      if (isAttributedQuotedSpeaker(text, castId)) a.talk = [[0.1, Math.max(0.6, dur - 0.2)]];
      actors.push(a);
    });

    // ---- camera grammar
    const palettes = envOf.get(setId)?.palettes || [];
    const ordered = ['establishing', 'wide', 'full', 'medium', 'close', 'xclose', 'insert'];
    const cycle = ['wide', 'medium', 'close', 'medium', 'full', 'close', 'medium', 'wide'];
    let size;
    if (changed && sceneLen >= 2) size = 'establishing';
    else if (changed) size = 'wide';
    else {
      const prefer = moodDef.size.filter(s => s !== prevSize);
      size = mood.intensity >= 2 && prefer.length ? pick(prefer, seed >>> 5) : cycle[(inSceneIdx + (seed % 3)) % cycle.length];
      if (size === prevSize) size = cycle[(cycle.indexOf(size) + 1) % cycle.length];
    }
    if (timeStop && setId === 'city') {
      const q = norm(text);
      if (/what if|the entire city/.test(q)) size = 'wide';
      else if (/freezes/.test(q)) size = 'wide';
      else if (/cars halt/.test(q)) size = 'medium';
      else if (/people stand|perfectly still/.test(q)) size = 'medium';
      else if (/rain hangs|suspended like glass|falling drop/.test(q)) size = 'close';
      else if (/step into|walk between/.test(q)) size = 'full';
      else if (/reach|touch|falling drop/.test(q)) size = 'insert';
      else if (/whole world belongs/.test(q)) size = 'wide';
      else if (/but you can still move/.test(q)) size = 'medium';
      else if (/sound behind|hear a sound/.test(q)) size = 'close';
      else if (/starting again|time is starting/.test(q)) size = 'wide';
    }
    if (size === 'xclose' && sinceXclose < 8) size = 'close';
    if (heldProp && size === 'close' && !changed && !seated && inSceneIdx % 2 === 0) size = 'insert';
    if (size === 'xclose') sinceXclose = 0; else sinceXclose++;
    prevSize = size; sizeCounts[size] = (sizeCounts[size] || 0) + 1;
    const wideish = size === 'establishing' || size === 'wide' || size === 'full';
    const moveChoices = (wideish ? ['drift', 'craneUp', 'pullOut', 'orbitR', 'orbitL', 'track'] : moodDef.move).filter(m => m !== prevMove);
    let move = pick(moveChoices.length ? moveChoices : ['drift'], seed >>> 7);
    if (timeStop && setId === 'city') {
      const q = norm(text);
      if (/what if|the entire city/.test(q)) move = 'pushIn';
      else if (/freezes|cars halt|people stand/.test(q)) move = 'track';
      else if (/rain hangs|suspended like glass/.test(q)) move = 'pushIn';
      else if (/step into|walk between/.test(q)) move = 'track';
      else if (/reach out|touch a falling/.test(q)) move = 'crashIn';
      else if (/whole world belongs/.test(q)) move = 'orbitR';
      else if (/sound behind|hear a sound/.test(q)) move = 'pushIn';
      else if (/starting again|time is starting/.test(q)) move = 'pullOut';
    }
    prevMove = move;
    const sign = i % 2 ? 1 : -1;
    const quotedSpeaker = actors.slice(1).find(actor => actor.talk?.length)?.id;
    const camTargets = size === 'insert'
      ? 'hero'
      : quotedSpeaker && ['close', 'xclose'].includes(size)
        ? quotedSpeaker
        : actors.length > 1 && !['close', 'xclose', 'insert'].includes(size)
          ? (quotedSpeaker ? ['hero', quotedSpeaker] : actors.slice(0, 2).map(actor => actor.id))
          : 'hero';
    const camera = {
      shot: size, target: camTargets, move,
      angle: sign * (16 + (seed % 17)), height: ({ establishing: 14, wide: 10, full: 8, medium: 6, close: 4, xclose: 2, insert: 10 })[size],
      amount: wideish ? 0.4 : 0.55,
      ...(size === 'insert' ? { focus: 'handR' } : {}),
      ...(timeStop && /sound behind|hear a sound/.test(norm(text)) ? { angle: 145, height: 7 } : {}),
      ...(timeStop && /starting again|time is starting/.test(norm(text)) ? { height: 13, amount: 0.5 } : {}),
    };
    // Room-aware camera planning: an establishing shot inside a bounded room asks the
    // camera solver to travel farther than the room can contain. Keep the establishing
    // intent as a wide master, then use a wide lens to preserve coverage from inside.
    // This is deterministic and leaves outdoor compositions unchanged.
    if (set.room) {
      if (camera.shot === 'establishing') camera.shot = 'wide';
      if (camera.shot === 'wide' || camera.shot === 'full') camera.fov = 72;
      else if (camera.shot === 'medium') camera.fov = 62;
      else if (camera.shot === 'close' || camera.shot === 'xclose') camera.fov = 48;
      camera.amount = Math.min(camera.amount, 0.32);
    } else if (set.interior && wideish) {
      camera.fov = 55;
    }

    // ---- palette, grade, particles
    let time = envOf.get(setId)?.defaultPalette;
    if (lexicon.nightWords.some(w => countHits(text, w)) && palettes.length) time = ['interiorNight', 'cityNight', 'night', 'stadiumNight', 'rooftopNight'].find(p => palettes.includes(p)) || time;
    else if (lexicon.goldenWords.some(w => countHits(text, w)) && palettes.includes('golden')) time = 'golden';
    const fx = {};
    const grade = moodDef.grade;
    if (grade && grade !== 'none' && mood.intensity >= 2) fx.grade = grade;
    if (/(snow|blizzard)/.test(norm(text))) fx.particles = 'snow'; else if (/(rain|storm)/.test(norm(text))) fx.particles = 'rain';
    else if (/(fire|flames|burning|embers)/.test(norm(text))) fx.particles = 'embers'; else if (/(stars|galaxy|universe)/.test(norm(text))) fx.particles = 'stars';
    if (mood.mood === 'shock' && mood.intensity >= 3) fx.shake = 0.6;
    if (timeStop) {
      // Global coordinates synchronize traffic, pedestrians, lighting and rain through every cut.
      fx.freezeAtGlobal = Number(timeStop.freezeAt.toFixed(3));
      fx.resumeAtGlobal = Number(timeStop.resumeAt.toFixed(3));
      if (beat.start < timeStop.resumeAt && beat.end > timeStop.freezeAt) {
        fx.freeze = Number(Math.max(0, timeStop.freezeAt - beat.start).toFixed(3));
        if (beat.end > timeStop.resumeAt) fx.resumeAt = Number((timeStop.resumeAt - beat.start).toFixed(3));
      }
    }

    // ---- overlays
    const overlays = [];
    const qty = extractQuantity(text, lexicon);
    sinceStat++;
    if (qty && sinceStat >= 3 && size !== 'xclose') {
      const namedOwners = present
        .map(id => ({ id, score: scoreKeywords(text, lexicon.characters[id] || []) }))
        .filter(x => x.score > 0)
        .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
      const refersToRecentPerson = /\b(?:his|her|their)\s+(?:head|number|net worth|wealth|fortune|balance|value)\b|\babove\s+(?:his|her|their)\s+head\b/.test(norm(text));
      const contextualOwner = refersToRecentPerson ? present[0] : undefined;
      const owner = namedOwners[0]?.id || contextualOwner || 'hero';
      overlays.push({ type: 'stat', value: qty.value, label: qty.label, actor: owner, pos: 'above', at: 0.35 });
      sinceStat = 0;
    }
    if (changed && sceneLen >= 2 && envOf.get(setId)?.displayName) overlays.push({ type: 'label', text: envOf.get(setId).displayName.toUpperCase(), corner: 'bl', at: 0.4, until: Math.min(3.2, dur) });
    const ruleMatch = /\brule\s+(one|two|three|four|five|six|seven|eight|nine|ten|\d+)\b/i.exec(text);
    if (ruleMatch && !overlays.some(o => o.type === 'title')) overlays.push({ type: 'title', small: 'RULE', big: ruleMatch[1].toUpperCase(), at: 0.2, until: Math.min(2.6, dur) });

    // ---- sound effects (registry-checked, rate-limited)
    const sfx = [];
    sinceSfx++;
    if (changed && i > 0 && sfxOK('whoosh')) sfx.push({ t: 0.05, name: 'whoosh', vol: 0.22, dur: 0.8 });
    if (sinceSfx >= 2 || changed) for (const e of lexicon.sfx) if (sfxOK(e.name) && scoreKeywords(text, e.keywords) > 0 && sfx.length < 2) { sfx.push({ t: Math.min(0.2 + (ew.idx >= 0 ? 0.2 : 0), Math.max(0.1, dur - 0.5)), name: e.name, vol: e.vol, dur: 1.2 }); sinceSfx = 0; break; }
    if (heldProp?.sfx && sfxOK(heldProp.sfx) && sfx.length < 2) sfx.push({ t: 0.1, name: heldProp.sfx, vol: 0.18, dur: 0.4 });

    // ---- crowd (opt-in, conservative, only behind wide shots)
    const crowdy = wideish && (scoreKeywords(text, lexicon.crowd) > 0 || Boolean(timeStop && setId === 'city'));
    const shot = {
      kind: '3d', id: `story-${String(i + 1).padStart(3, '0')}`, vo: text, set: setId, time, variant: (i * 7 + 3) % 97,
      actors, camera, cut: changed ? 'cut' : 'flow',
    };
    if (crowdy) {
      const c = timeStop && setId === 'city' ? [0, 0, -2.6] : (set.marks.center || hp);
      shot.crowd = {
        count: timeStop && setId === 'city' ? 44 : 36,
        center: timeStop && setId === 'city' ? c : [c[0], 0, c[2] - 5],
        width: timeStop && setId === 'city' ? 18 : 10,
        depth: timeStop && setId === 'city' ? 7 : 4,
        activity: timeStop && setId === 'city' ? 'walk' : 'idle',
        seed: seed % 997, scale: 0.95,
      };
    }
    if (overlays.length) shot.overlays = overlays;
    if (timeStop && setId === 'city' && /touch|drop/.test(norm(text))) {
      shot.props = [{ type: 'ball', pos: `${heroMark}+0.65,1.2,1.3`, color: '#b9d9f0', scale: 1.35 }];
    }
    if (Object.keys(fx).length) shot.fx = fx;
    if (sfx.length) shot.sfx = sfx;
    shot.director = { mood: mood.mood, intensity: mood.intensity, sceneConfidence: plan.confidence, sceneEvidence: plan.evidence.slice(0, 4), moodEvidence: mood.evidence.slice(0, 4), cast: present, ...(timeStop ? { sequence: 'coordinated-time-stop', worldFreezeAt: timeStop.freezeAt, worldResumeAt: timeStop.resumeAt } : {}) };
    shots.push(shot);
    if (plan.confidence === 'inherited' && changed) notes.push({ shot: i, issue: 'set chosen with no keyword evidence (fallback)', text: text.slice(0, 80) });
    if (plan.confidence === 'inherited' && inSceneIdx === 0 && i > 0) notes.push({ shot: i, issue: 'scene change without evidence', text: text.slice(0, 80) });
  });

  // Framing safety: `cut: "flow"` starts the new shot from the previous shot's final camera. When a full/wide shot follows a
  // tighter one, that inherited lens has the hero's feet out of frame at t=0 (audit: "wide shot but feet are out of frame").
  // A real cut gives the wide shot its own composition; the quality gates themselves are unchanged.
  const TIER = { insert: 0, xclose: 0, close: 1, medium: 2, full: 3, wide: 4, establishing: 5 };
  for (let k = 1; k < shots.length; k++) {
    const cur = shots[k], prv = shots[k - 1];
    if (cur.cut !== 'flow' || !['full', 'wide'].includes(cur.camera.shot)) continue;
    if ((TIER[prv.camera.shot] ?? 2) < TIER[cur.camera.shot]) cur.cut = 'cut';
  }

  // honesty checks: every emitted ID must exist in the runtime registry
  const problems = [];
  for (const [i, s] of shots.entries()) {
    if (!registry.sets[s.set]) problems.push(`shot ${i}: set ${s.set}`);
    for (const a of s.actors) { if (a.id !== 'hero' && !castOK(a.id)) problems.push(`shot ${i}: cast ${a.id}`); for (const p of [a.pose, ...(a.poses || []).map(k => k.pose)]) if (p && !poseOK(p)) problems.push(`shot ${i}: pose ${p}`); for (const f of [a.face, ...(a.faces || []).map(k => k.face)]) if (f && !faceOK(f)) problems.push(`shot ${i}: face ${f}`); if (a.hold?.R && !propOK(a.hold.R)) problems.push(`shot ${i}: hold ${a.hold.R}`); }
    for (const c of s.sfx || []) if (!sfxOK(c.name)) problems.push(`shot ${i}: sfx ${c.name}`);
  }
  if (problems.length) throw new Error(`Story director produced unregistered IDs:\n${problems.slice(0, 20).join('\n')}`);

  const sceneChanges = shots.filter((s, i) => i && s.set !== shots[i - 1].set).length;
  const report = {
    engine: 'story-director-v2', deterministic: true, usesNetwork: false,
    beats: beats.length, scenes: sceneChanges + 1, uniqueSets: [...new Set(shots.map(s => s.set))],
    shotSizes: sizeCounts, actorsPerShot: shots.reduce((a, s) => { a[s.actors.length] = (a[s.actors.length] || 0) + 1; return a; }, {}),
    overlays: shots.reduce((n, s) => n + (s.overlays?.length || 0), 0), sfxCues: shots.reduce((n, s) => n + (s.sfx?.length || 0), 0),
    seatedShots: shots.filter(s => s.actors[0].support).length, crowdShots: shots.filter(s => s.crowd).length,
    lowConfidenceDecisions: notes, humanReviewRequired: true,
    specialSequence: timeStop ? { type: 'coordinated-time-stop', freezeAt: timeStop.freezeAt, resumeAt: timeStop.resumeAt, synchronized: ['traffic', 'pedestrian crowd', 'rain', 'environment lighting'] } : undefined,
    limitations: ['keyword/lexicon model: no negation, irony, metaphor or implied-location understanding', 'one hero + up to 2 supporting actors; no authored multi-character choreography', 'props limited to held items; no set dressing authored per beat'],
  };
  return { shots, report, beats };
}
