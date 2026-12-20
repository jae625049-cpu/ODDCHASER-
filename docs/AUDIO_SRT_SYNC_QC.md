# Audio ↔ subtitle synchronization QC

This is a non-rendering production check. It compares SRT cue timing with silence intervals detected in the supplied master voiceover using FFmpeg's `silencedetect` filter.

## Run

```bash
node tools/qc/audio-srt-sync.mjs "path/to/voiceover.mp3" "path/to/subtitles.srt"
```

Requires `ffmpeg` and `ffprobe`. Writes `out/qc/audio-srt-sync.json`.

## Interpretation

- Cues extending beyond the audio and out-of-order/overlapping cues are hard errors.
- A cue with at least 65% detected silence is a review warning.
- If at least 35% of all cue-covered time is silent (with three or more cues), the report fails as a likely voiceover/SRT mismatch.
- Silence detection is deliberately conservative and is not forced phoneme alignment. Quiet speech and intentional pauses must be reviewed by listening.

This check does not render, preview, encode, or modify media.
