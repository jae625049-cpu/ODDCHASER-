// Audio/SRT cross-check core. Pure functions are shared by the CLI and self-tests.
export function parseSrt(input) {
  const blocks = String(input || '').replace(/^\uFEFF/, '').trim().split(/\r?\n\s*\r?\n/);
  const cues = [];
  const stamp = (value) => {
    const m = /^(\d{2}):(\d{2}):(\d{2}),(\d{3})$/.exec(value.trim());
    if (!m) return NaN;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
  };
  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const timeLine = lines.find(line => line.includes('-->'));
    if (!timeLine) continue;
    const [a, b] = timeLine.split('-->').map(s => s.trim().split(/\s+/)[0]);
    const start = stamp(a), end = stamp(b);
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
      cues.push({ index: cues.length + 1, start, end, text: lines.filter(s => s !== timeLine && !/^\d+$/.test(s)).join(' ') });
    }
  }
  return cues;
}

export function overlapDuration(a, b) {
  return Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
}

export function analyzeCueSilence(cues, silences, audioDuration) {
  const issues = [];
  let totalCueSeconds = 0, totalSilentSeconds = 0;
  let previousStart = -Infinity, previousEnd = -Infinity;
  for (const cue of cues) {
    const duration = cue.end - cue.start;
    totalCueSeconds += duration;
    if (cue.start < previousStart || cue.start < previousEnd - 0.02) {
      issues.push({ severity: 'error', cue: cue.index, code: 'CUE_ORDER', message: 'Subtitle cues overlap or are out of order.' });
    }
    if (cue.end > audioDuration + 0.08) {
      issues.push({ severity: 'error', cue: cue.index, code: 'CUE_OUTSIDE_AUDIO', message: 'Subtitle cue extends beyond the voiceover.' });
    }
    const silent = silences.reduce((sum, interval) => sum + overlapDuration(cue, interval), 0);
    const ratio = duration > 0 ? Math.min(1, silent / duration) : 1;
    totalSilentSeconds += Math.min(duration, silent);
    if (ratio >= 0.65 && duration >= 0.45) {
      issues.push({ severity: 'warning', cue: cue.index, code: 'MOSTLY_SILENT', silenceRatio: Number(ratio.toFixed(3)), message: 'Most of this subtitle cue overlaps detected silence; inspect its timing.' });
    }
    previousStart = cue.start;
    previousEnd = Math.max(previousEnd, cue.end);
  }
  const coverageSilenceRatio = totalCueSeconds ? totalSilentSeconds / totalCueSeconds : 1;
  if (coverageSilenceRatio >= 0.50 && cues.length >= 5) {
    issues.push({ severity: 'error', code: 'GLOBAL_SYNC_MISMATCH', silenceRatio: Number(coverageSilenceRatio.toFixed(3)), message: 'A large share of the subtitle timeline overlaps silence; the SRT may not match this voiceover.' });
  }
  return {
    cueCount: cues.length,
    subtitleDuration: cues.length ? cues[cues.length - 1].end - cues[0].start : 0,
    cueCoveredSeconds: Number(totalCueSeconds.toFixed(3)),
    silentOverlapSeconds: Number(totalSilentSeconds.toFixed(3)),
    silenceRatio: Number(coverageSilenceRatio.toFixed(3)),
    issues,
    status: issues.some(x => x.severity === 'error') ? 'FAIL' : issues.length ? 'PASS_WITH_WARNINGS' : 'PASS',
  };
}
