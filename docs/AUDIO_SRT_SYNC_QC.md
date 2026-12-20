# Audio ↔ subtitle synchronization QC

This is a non-rendering production check. It compares SRT cue timing with silence intervals detected in the supplied master voiceover using FFmpeg's `silencedetect` filter.

## Run

```bash
node tools/qc/audio-srt-sync.mjs "path/to/voiceover.mp3" "path/to/subtitles.srt"
```

Requires `ffmpeg` and `ffprobe`. Writes `out/qc/audio-srt-sync.json`.

## Interpretation

- Invalid, out-of-order, or overlapping cues are hard errors.
- Cues extending materially beyond the audio are hard errors.
- A cue with at least 65% detected silence is a review warning.
- If at least 50% of cue-covered time overlaps detected silence (with five or more cues), the report adds a global review warning; it does not fail the gate.
- The detector uses `-50dB` and a `0.18s` minimum interval. These values are diagnostic heuristics, not speech recognition or forced phoneme alignment.
- Quiet speech, breaths, room tone and intentional pauses can be classified as silence. Listen to the audio before changing otherwise valid subtitle timing.

Only objective timing-structure failures produce `FAIL`. Silence overlap alone produces `PASS_WITH_WARNINGS` and never blocks production automatically.

This check does not render, preview, encode, or modify media.
