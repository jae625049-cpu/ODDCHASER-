# How to use ODDCHASER V7

ODDCHASER V7 is an episode-independent production engine. It ships without a publishable story, voiceover, subtitle file, episode timeline, or final video.

1. Install dependencies: `npm ci`.
2. Create a clean workspace: `npm run episode:new -- <episode-slug>`.
3. Add your narration as `assets/<slug>/voiceover.mp3` and matching subtitles as `assets/<slug>/subtitles.srt`.
4. Generate a first-pass shot plan: `node tools/production/auto-director.mjs <slug> assets/<slug>/subtitles.srt --title "Your title"`.
5. Generate timing: `node tools/cloud/timing-from-srt.mjs <slug> assets/<slug>/subtitles.srt assets/<slug>/voiceover.mp3`.
6. Validate: `node tools/cloud/validate-episode.mjs <slug> assets/<slug>/voiceover.mp3 assets/<slug>/subtitles.srt`.
7. Run engine checks: `npm run typecheck && npm test`.
8. Run pre-render QC: `npm run episode:preflight -- <slug>`.
9. Render a preview: `npm run episode:preview -- <slug>`; watch the entire preview and review its QC outputs.
10. Only after approval, render the final: `npm run episode:build -- <slug>`.

See [V7_START_HERE.md](V7_START_HERE.md) for the complete input/output workflow. The `tests/fixtures/engine-validation/` files are synthetic QA data only; they contain no publishable story or original narration.
