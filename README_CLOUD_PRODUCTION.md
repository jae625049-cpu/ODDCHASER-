# ODDCHASER Universal Cloud Production

The cloud pipeline is episode-agnostic. No episode slug, script, voiceover, subtitle file, timing file, or final video is bundled with the engine.

## Prepare an episode

```bash
npm run episode:new -- <slug>
```

Place the original narration at `assets/<slug>/voiceover.mp3` and its matching SRT at `assets/<slug>/subtitles.srt`. Generate the shot plan from the SRT or provide a hand-authored `public/episodes/<slug>/episode.json`:

```bash
node tools/production/auto-director.mjs <slug> assets/<slug>/subtitles.srt --title "Your episode title"
node tools/cloud/timing-from-srt.mjs <slug> assets/<slug>/subtitles.srt assets/<slug>/voiceover.mp3
node tools/cloud/validate-episode.mjs <slug> assets/<slug>/voiceover.mp3 assets/<slug>/subtitles.srt
```

## Quality and preview

```bash
npm run typecheck
npm test
npm run episode:preflight -- <slug>
npm run episode:preview -- <slug>
```

Watch the full preview and inspect contact sheets and reports. Fix every blocking error before final rendering.

## Final rendering

Use `.github/workflows/render-episode.yml` and supply the episode slug, voiceover path, and subtitle path as workflow inputs. The workflow does not assume a particular episode or story. Review the candidate artifact and run the separate approval workflow only after complete human review.

## Separation policy

Keep story scripts, narration, subtitles, mixes, timing files, and rendered media in episode-specific working folders. Do not add real episode content to the universal engine release. The synthetic fixture in `tests/fixtures/engine-validation/` exists only for automated engine regression tests.
