export type SpeechVisemeKey = { t: number; open: number };
export type SpeechWindow = [number, number];
export type SpeechWordCue = [string, number];

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
function graphemeOpenness(char: string): number {
  const c = char.toLowerCase();
  if ("aáàâäãå".includes(c)) return 0.92;
  if ("oóòôöõ".includes(c)) return 0.84;
  if ("eéèêë".includes(c)) return 0.69;
  if ("uúùûü".includes(c)) return 0.58;
  if ("iíìîïyý".includes(c)) return 0.43;
  if ("bmp".includes(c)) return 0.035;
  if ("fv".includes(c)) return 0.19;
  if ("szx".includes(c)) return 0.24;
  return 0.32;
}
/**
 * Build deterministic viseme-like mouth apertures from aligned word starts.
 * SRT word cues have no phoneme boundaries, so this is an approximation, not forced alignment.
 */
export function buildSpeechVisemes(words: SpeechWordCue[] | undefined, windows: SpeechWindow[], duration: number): SpeechVisemeKey[] {
  if (!words?.length || !windows.length || !Number.isFinite(duration) || duration <= 0) return [];
  const sorted = words.filter(([word, t]) => typeof word === "string" && Number.isFinite(t))
    .map(([word, t]) => [word, Math.max(0, t)] as SpeechWordCue).sort((a, b) => a[1] - b[1]);
  const spans = windows.map(([a, b]) => [clamp(a, 0, duration), clamp(b, 0, duration)] as SpeechWindow).filter(([a, b]) => b > a);
  const keys: SpeechVisemeKey[] = [];
  for (let wi = 0; wi < sorted.length; wi++) {
    const [rawWord, start] = sorted[wi];
    const chars = [...rawWord.normalize("NFKC").toLowerCase()].filter(c => /[\p{L}\p{N}]/u.test(c));
    if (!chars.length) continue;
    const next = sorted.slice(wi + 1).find(([, t]) => t > start + 0.015)?.[1];
    const wordDur = clamp(next === undefined ? 0.22 : (next - start) * 0.82, 0.10, 0.34);
    const end = Math.min(duration, start + wordDur);
    const active = spans.find(([a, b]) => start < b && end > a);
    if (!active) continue;
    const [windowStart, windowEnd] = active;
    const localStart = Math.max(windowStart, start), localEnd = Math.min(windowEnd, end);
    if (localEnd <= localStart) continue;
    keys.push({ t: Math.max(windowStart, start - 0.025), open: 0 });
    for (let ci = 0; ci < chars.length; ci++) {
      const sampleT = start + ((ci + 0.5) / chars.length) * wordDur;
      if (sampleT >= windowStart && sampleT <= windowEnd) keys.push({ t: sampleT, open: graphemeOpenness(chars[ci]) });
    }
    keys.push({ t: Math.min(windowEnd, end + 0.025), open: 0 });
  }
  const byTime = new Map<number, SpeechVisemeKey>();
  for (const key of keys) {
    const t = clamp(key.t, 0, duration);
    byTime.set(Math.round(t * 1000) / 1000, { t, open: clamp(key.open, 0, 1) });
  }
  return [...byTime.values()].sort((a, b) => a.t - b.t);
}
export function sampleSpeechViseme(track: SpeechVisemeKey[] | undefined, t: number): number | undefined {
  if (!track?.length || !Number.isFinite(t)) return undefined;
  if (t <= track[0].t) return track[0].open;
  const last = track[track.length - 1];
  if (t >= last.t) return last.open;
  let lo = 0, hi = track.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (track[mid].t <= t) lo = mid; else hi = mid;
  }
  const a = track[lo], b = track[hi];
  const k = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  return clamp(a.open + (b.open - a.open) * k, 0, 1);
}
