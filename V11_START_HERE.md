# V11 quick start

1. Install dependencies with `npm ci`.
2. Ensure `ffmpeg` and `ffprobe` are on PATH.
3. Run `npm run qc:ai-pipeline`.
4. Render a preview using `npm run episode:preview -- <episode-slug>`.
5. Inspect it using `npm run ai:inspect -- <path-to-mp4> <episode-slug>`.
6. Optionally configure `ANTHROPIC_API_KEY` as an environment secret and run `npm run ai:claude-review -- <technical-review.json>`.
7. Review all findings. Only a human-approved EDL with `approved: true` can be applied.

See `docs/ai-production/README.md` for workflow, EDL schema, privacy, and limitations.
