# ODDCHASER V11.1 — AI review and targeted repair loop

## Implemented

- Upgraded media inspection to count frames, scan the complete video stream for decoder errors, collect up to 36 evenly distributed review frames, detect black intervals, and report audio silence.
- Added timestamp-to-shot mapping for Claude visual-review issues. It emits a repair job per issue, with shot ID, environment, exact frame range and a targeted render command. It does not edit episode source data.
- Added exact-shot re-render command using the existing Remotion range-render path. It creates a preview clip only and never overwrites the master.
- Added exact-frame shot replacement. The tool requires identical resolution/FPS and the precise expected frame count, re-encodes the surrounding video sections to a consistent H.264 format, inserts the replacement shot, preserves the original master audio, validates final frame count/duration and writes a new output file.
- Expanded AI pipeline self-tests to exercise the complete replacement flow on a synthetic 180-frame H.264/AAC video.
- Updated workflow documentation and version/lock metadata to 11.1.0.

## Verification performed in this environment

- `npm run qc:ai-pipeline`: PASS — syntax, human-review/critical-error gate and synthetic frame-aligned replacement. The test confirms 180 output frames and preserved audio stream.
- `npm run deps:lock-check`: PASS — manifest and lock versions are synchronized.
- `npm run ai:inspect -- /mnt/data/v11_smoke/synthetic.mp4 smoke-final`: PASS — complete decode, 4 review samples, 1280x720/60 FPS, H.264 with AAC audio, no heuristic findings. The 720p synthetic test fixture is not a production-resolution render.
- `node tools/ai/production-gate.mjs out/ai-review/smoke-final/technical-review.json`: correctly returns `REQUIRES_HUMAN_REVIEW`, never automatic approval.

## Not verified / external requirements

- Project dependencies are not installed in this editing environment. Full `npm ci`, semantic TypeScript typecheck, Remotion browser QA, complete engine test suite and a real episode render were not run.
- No real ODDCHASER episode master/episode workspace was supplied for a production render or actual repair. Targeted rerender is implemented but was not run against a real episode.
- Claude API review was not invoked because it requires a user-provided API key and may incur charges.
- Human review of the entire final picture and sound remains mandatory. No software pipeline can guarantee zero defects.

## Release status

V11.1 is a tested source-level repair-workflow update and production candidate. It is not certified as a final release render. Full browser-backed tests, a real episode render, post-render QC and human playback review remain outstanding.
