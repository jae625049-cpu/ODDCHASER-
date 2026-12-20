// Audio/SRT cross-check core. Pure functions are shared by the CLI and self-tests.
function parseTimestamp(value) {
  const m = /^(\d{2}):(\d{2}):(\d{2}),(\d{3})$/.exec(String(value).trim());
  if (!m) return NaN;
  const hours = Number(m[1]), minutes = Number(m[2]), seconds = Number(m[3]), millis = Number(m[4]);
  if (minutes > 59 || seconds > 59) return NaN;
  return hours * 3600 + minutes * 60 + seconds + millis / 1000;
}

export function parseSrt(input) {
  const normalized = String(input || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];
  const cues = [];
  for (const block of normalized.split(/\n\s*\n/)) {
    const lines = block.split('\n').map(line => line.trim()).filter(Boolean);
    const timeLine = lines.find(line => line.includes('-->'));
    if (!timeLine) continue;
    const parts = timeLine.split('-->');
    if (parts.length !== 2) continue;
    const start = parseTimestamp(parts[0].trim().split(/\s+/)[0]);
    const end = parseTimestamp(parts[1].trim().split(/\s+/)[0]);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    cues.push({
      index: cues.length + 1,
      start,
      end,
      text: lines.filter(line => line !== timeLine && !/^\d+$/.test(line)).join(' '),
    });
  }
  return cues;
}

export function overlapDuration(a, b) {
  return Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
}

function mergeIntervals(intervals, audioDuration) {
  const sorted = intervals
    .filter(x => Number.isFinite(x.start) && Number.isFinite(x.end) && x.end > x.start)
    .map(x => ({ start: Math.max(0, x.start), end: Math.min(audioDuration, x.end) }))
    .filter(x => x.end > x.start)
    .sort((a, b) => a.start - b.start);
  const merged = [];
  for (const interval of sorted) {
    const last = merged[merged.length - 1];
    if (last && interval.start <= last.end) last.end = Math.max(last.end, interval.end);
    else merged.push({ ...interval });
  }
  return merged;
}

export function analyzeCueSilence(cues, silences, audioDuration) {
  const issues = [];
  if (!Number.isFinite(audioDuration) || audioDuration <= 0) {
    return {
      cueCount: cues.length, subtitleDuration: 0, cueCoveredSeconds: 0,
      silentOverlapSeconds: 0, silenceRatio: 0,
      issues: [{ severity: 'error', code: 'INVALID_AUDIO_DURATION', message: 'Audio duration must be a positive finite number.' }],
      status: 'FAIL',
    };
  }

  const intervals = mergeIntervals(silences, audioDuration);
  let totalCueSeconds = 0;
  let totalSilentSeconds = 0;
  let previousStart = -Infinity;
  let previousEnd = -Infinity;

  for (const cue of cues) {
    const duration = cue.end - cue.start;
    if (!Number.isFinite(cue.start) || !Number.isFinite(cue.end) || cue.start < 0 || duration <= 0) {
      issues.push({ severity: 'error', cue: cue.index, code: 'INVALID_CUE_TIME', message: 'Subtitle cue has invalid or negative timing.' });
      continue;
    }

    totalCueSeconds += duration;
    if (cue.start < previousStart - 0.001 || cue.start < previousEnd - 0.02) {
      issues.push({ severity: 'error', cue: cue.index, code: 'CUE_ORDER', message: 'Subtitle cues overlap or are out of order.' });
    }
    if (cue.end > audioDuration + 0.08) {
      issues.push({ severity: 'error', cue: cue.index, code: 'CUE_OUTSIDE_AUDIO', message: 'Subtitle cue extends beyond the voiceover.' });
    }

    const silent = intervals.reduce((sum, interval) => sum + overlapDuration(cue, interval), 0);
    const ratio = duration > 0 ? Math.min(1, silent / duration) : 0;
    totalSilentSeconds += Math.min(duration, silent);
    if (ratio >= 0.65 && duration >= 0.45) {
      issues.push({
        severity: 'warning', cue: cue.index, code: 'MOSTLY_SILENT',
        silenceRatio: Number(ratio.toFixed(3)),
        message: 'Most of this subtitle cue overlaps detected silence; inspect its timing and listen to the voiceover.',
      });
    }
    previousStart = cue.start;
    previousEnd = Math.max(previousEnd, cue.end);
  }

  const coverageSilenceRatio = totalCueSeconds ? Math.min(1, totalSilentSeconds / totalCueSeconds) : 0;
  // Silence detection is heuristic: quiet speech, breaths and intentional pauses can all be
  // classified as silence. A high global ratio therefore triggers human review, never a hard fail.
  if (coverageSilenceRatio >= 0.50 && cues.length >= 5) {
    issues.push({
      severity: 'warning', code: 'GLOBAL_SILENCE_OVERLAP',
      silenceRatio: Number(coverageSilenceRatio.toFixed(3)),
      message: 'A large share of subtitle cue time overlaps detected silence; manually listen and verify synchronization.',
    });
  }

  return {
    cueCount: cues.length,
    subtitleDuration: cues.length ? cues[cues.length - 1].end - cues[0].start : 0,
    cueCoveredSeconds: Number(totalCueSeconds.toFixed(3)),
    silentOverlapSeconds: Number(totalSilentSeconds.toFixed(3)),
    silenceRatio: Number(coverageSilenceRatio.toFixed(3)),
    issues,
    status: issues.some(issue => issue.severity === 'error') ? 'FAIL' : issues.length ? 'PASS_WITH_WARNINGS' : 'PASS',
  };
}
