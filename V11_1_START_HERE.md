# ODDCHASER V11.1 — Start Here

## What changed

V11.1 adds a complete, tested synthetic workflow for inspecting a rendered video, mapping AI review timestamps to shots, rendering only the affected shot, and replacing that frame-aligned range in a new master while preserving the original soundtrack.

## Install

Use Node.js 22 and Python 3.11+; install FFmpeg/FFprobe and project dependencies:

```bash
npm ci
```

Then verify:

```bash
npm run deps:verify
npm run qc:ai-pipeline
npm test
npm run typecheck
```

## AI video review

```bash
npm run ai:inspect -- path/to/master.mp4 my-episode --interval 15
```

This creates a JSON report, Markdown report and sampled frames under `out/ai-review/my-episode/`.

Optional Claude vision review (may incur API charges; requires an Anthropic API key in the environment):

```bash
export ANTHROPIC_API_KEY="..."
npm run ai:claude-review -- out/ai-review/my-episode/technical-review.json
```

## Targeted shot repair

Map Claude findings to shot indexes:

```bash
npm run ai:repair-plan -- my-episode out/ai-review/my-episode/claude-visual-review.json
```

Inspect the exact render command without rendering:

```bash
npm run ai:rerender-shot -- my-episode 12 --dry-run
```

After correcting that shot in the episode source, render it:

```bash
npm run ai:rerender-shot -- my-episode 12
```

Replace that exact interval in an existing master (the output must be a new file):

```bash
npm run ai:apply-shot-repair -- final/master.mp4 out/my-episode/preview_START-END.mp4 START_SECONDS END_SECONDS final/master-repaired.mp4
```

The replacement must match the exact 60 FPS frame count and dimensions. The source master audio is preserved. The tool never overwrites the source.

## Release rule

A clean technical report returns `REQUIRES_HUMAN_REVIEW`, not an automatic approval. Review the complete final video and soundtrack before publishing. This engine cannot guarantee zero defects.
