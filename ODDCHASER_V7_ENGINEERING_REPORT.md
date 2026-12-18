# ODDCHASER UNIVERSAL ENGINE V7.0 — Engineering Report

## Objective

Remove the bundled video/episode script and turn the release into an episode-independent engine. The engine now waits for the owner to provide a new episode's narration/subtitles or a hand-authored shot plan.

## Production content removed

- Removed the bundled `episode-001` story plan, its shot narration and story overlays.
- Removed the bundled `pipetest` demonstration episode.
- Removed the original episode voiceover MP3 and SRT.
- Removed episode-specific timing, cinematic-analysis, asset-integrity and pre-render reports from the production tree.
- Removed legacy episode-001 start/install/handoff instructions and the fixed-ID one-click workflow.
- Removed default episode slugs from the reusable production commands and GitHub workflow inputs.

## Engine retained

- Remotion composition and renderer, Three.js / React Three Fiber scene systems.
- Character rigging, poses, facial expressions, animation and seated support/IK logic.
- 55 registered environments and procedural world packs.
- Camera planning, room-aware director, story director, overlays, props, lighting, particles, audio and SFX systems.
- Preview renderer, pre-render gate, cloud sharding/resume/assembly, episode validation and release approval tools.
- Universal asset library, story lexicon, director rules, environment presets and all engine source modules.

## New universal workflow

- Added `npm run episode:new -- <slug>` to create an empty episode workspace and matching asset folder.
- Added blank episode and timing templates under `templates/episode/`.
- Added `V7_START_HERE.md` with the new input → scene plan → timing → validation → preview → final render workflow.
- Remotion Studio opens with an explicit empty-input state (`__input_required__`) instead of loading an included episode.
- Episode-specific render, preview and preflight commands require a slug; no story is selected by default.

## QA fixture policy

Automated tests still need structured shot data to validate seated poses, furniture supports, camera planning and room-aware layout. The old episode content was therefore replaced with a scrubbed structural fixture under `tests/fixtures/engine-validation/`:

- 105 neutral test shots; no `vo` narration field.
- No story title, story overlays, or named story characters; cast labels are `Test Actor N`.
- Timing fixture contains only shot start/duration values; original word-level subtitle timing was removed.
- Synthetic generic subtitle cues and a generated sine-wave MP3 are used only by the production self-test.
- This fixture is not a production episode and must not be published.

## Checks performed

Passed:
- New workspace creation smoke test; confirmed it creates only a blank workspace and no story script.
- Node syntax checks for all `.mjs` and `.cjs` tools.
- Python compile check for tools.
- Smart Layout: 13/13.
- Seated IK static checks: 10/10.
- Furniture layout: 79 support anchors, 0 unanchored seated poses, 0 blocked exits, 0 actor/furniture collisions, 0 actor/actor root overlaps, 0 missing stand-up transitions, 5 mesh/metadata checks.
- Scene repair regression.
- Room-aware director regression.
- Camera planning regression.
- Crowd layout regression.
- Universal library: 22 checks passed.
- World packs: 15 checks passed.
- Asset catalog: 7 checks passed.
- Episode repair regression.
- Cloud shard manifest self-test.
- Cloud shard-pool self-test.
- FFmpeg shard assembly self-test: 1080p60 test output with AAC 48 kHz stereo; stale fingerprint rejected.
- Package and lockfile name/version synchronized at `oddchaser-universal-engine@7.0.0`.

Not certified in this editing runtime:
- Full `npm test` could not complete because the interrupted `npm ci` left dependencies incomplete (`@remotion/bundler` and `esbuild` missing).
- `npm run typecheck` could not complete because dependency type packages were incomplete.
- Browser-backed Remotion preview and final episode rendering were not run. No final video is claimed.

## Release status

V7.0 is the episode-independent engine package. It is not a certification that every engine subsystem is error-free, and it does not contain a rendered video. Install dependencies fully in a network-enabled environment, run `npm run typecheck` and `npm test`, then supply a real episode slug and inputs before running episode preflight/preview/final render.
