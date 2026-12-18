# ODDCHASER UNIVERSAL ENGINE V7.0 — Start Here

## What changed

V7 is a reusable production engine, not a preloaded episode project. The former Episode 001 and pipeline-demo story packages, narration, subtitles, timing, and episode-specific output reports have been removed from the production tree. Engine systems, reusable story analysis, camera planning, character/scene rendering, world libraries, QC tools, preview rendering, and cloud shard tooling remain.

The `tests/fixtures/engine-validation/` folder contains only synthetic, non-publishable QA fixtures. Its shot plan has no dialogue/script and its audio is a generated test tone; it is not an episode or production asset.

## Create a new episode workspace

```bash
npm run episode:new -- my-first-episode
```

This creates:

- An empty `public/episodes/my-first-episode/` workspace (the director creates `episode.json` from your subtitles).
- `public/episodes/my-first-episode/timing.json`
- `assets/my-first-episode/INPUTS.txt`

No story, voiceover, subtitle, or character package is preselected. If you prefer to author the shot plan manually, copy `templates/episode/episode.template.json` to `public/episodes/<slug>/episode.json`.

## Add your episode inputs

1. Put the original narration at `assets/<slug>/voiceover.mp3`.
2. Put the matching subtitle file at `assets/<slug>/subtitles.srt`.
3. Generate a first-pass scene plan:

```bash
node tools/production/auto-director.mjs <slug> assets/<slug>/subtitles.srt --title "Your episode title"
```

4. Generate timing and validate the episode:

```bash
node tools/cloud/timing-from-srt.mjs <slug> assets/<slug>/subtitles.srt assets/<slug>/voiceover.mp3
node tools/cloud/validate-episode.mjs <slug> assets/<slug>/voiceover.mp3 assets/<slug>/subtitles.srt
```

5. Run the pre-render gate and preview:

```bash
npm run episode:preflight -- <slug>
npm run episode:preview -- <slug>
```

6. After watching and approving the preview, render the final video:

```bash
npm run episode:build -- <slug>
```

## Open Remotion Studio

```bash
npm run studio
```

The `Episode` composition opens in an empty-input state. Supply a real episode slug when rendering, for example:

```bash
npx remotion render Episode out/my-first-episode.mp4 --props='{"slug":"my-first-episode"}'
```

## Engine checks

```bash
npm ci
npm run typecheck
npm test
```

`npm test` validates engine behavior against synthetic QA fixtures. It does not claim that a user episode is valid; run the episode-specific preflight command for each new slug.

## Important separation rule

Never commit real episode scripts, voiceovers, subtitles, mixes, timing outputs, or final videos into the engine release. Keep them in the matching `public/episodes/<slug>/`, `assets/<slug>/`, `out/<slug>/`, and `final/` working locations, and package the engine separately.
