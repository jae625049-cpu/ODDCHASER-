# ODDCHASER V11.1 — AI-assisted production, review and targeted repair

This is an approval-gated workflow, not a promise of zero defects. Local FFmpeg/FFprobe tools do not need an AI key. Claude is optional and is called only when explicitly requested; it receives sampled JPEG frames and technical metadata, not the entire video or audio track.

## Recommended production loop

1. Render a preview or master: `npm run episode:preview -- <slug>` or `npm run episode:build -- <slug>`.
2. Create evidence with a full video decode scan and visual samples: `npm run ai:inspect -- <video.mp4> <slug> --interval 15`.
3. Optional Claude vision review: set `ANTHROPIC_API_KEY` as an environment secret and run `npm run ai:claude-review -- out/ai-review/<slug>/technical-review.json`. The command sends no content unless explicitly invoked. The review remains advisory.
4. Map Claude findings to source shots: `npm run ai:repair-plan -- <slug> <path-to-claude-visual-review.json>`. This creates `out/ai-review/<slug>/targeted-repair-plan.json` with the shot number, ID, environment and frame-aligned boundaries.
5. Correct the authored episode/shot source first. The repair planner never guesses content changes or modifies episode files.
6. Re-render one shot only: `npm run ai:rerender-shot -- <slug> <shot-number>`. Add `--dry-run` to inspect the exact frames and output path without running Remotion. Output is a preview clip under `out/<slug>/`.
7. Replace that exact interval in an existing master, preserving the original audio and leaving the source untouched: `npm run ai:apply-shot-repair -- <master.mp4> <rerendered-shot.mp4> <start-sec> <end-sec> <new-master.mp4>`. Boundaries must align to 60 FPS; clip frame count and dimensions must match exactly. The tool validates output frame count and duration before publishing a new file.
8. Re-run `ai:inspect` on the new master, then watch the complete video and inspect audio. The release gate never auto-approves artistic quality.

## Technical inspector coverage

- FFprobe metadata, counted video frames, codecs, dimensions, frame rate and audio streams.
- Complete video decode scan to catch decode errors.
- Up to 36 evenly distributed review frames, at 960 px wide, for visual review.
- Black interval detection and audio silence interval detection.
- Output: `technical-review.json`, `technical-review.md`, and sampled frames.

A successful decode does not prove visual correctness. Sparse frames cannot prove every frame is defect-free. Lip-sync, acting, continuity, semantic scene quality and unexpected geometry intersections still need visual/audio review and the engine's browser-based scene audit.

## Safe editing boundaries

- Cut-only EDL editor (`ai:apply-edits`) requires `approved: true` and never overwrites its source.
- Targeted shot replacement is exact-frame based and preserves the original master audio. It requires the source episode to be corrected before rerendering; the tool does not mutate episode JSON.
- Neither tool synthesizes new character animation or repairs a rig automatically.
- Outputs are new files. Keep the original master and the repair clip until the new master has been reviewed.

## Claude cost and privacy

- Offline QC and shot replacement use local FFmpeg/FFprobe and are free of model API charges.
- Claude vision review requires a user-supplied API key and may incur charges from Anthropic.
- Only sampled still frames and technical metadata are uploaded by the Claude adapter; complete video/audio files are not uploaded.
- Keep API keys in environment variables or secret stores, never in source, ZIPs, JSON, logs or screenshots.
