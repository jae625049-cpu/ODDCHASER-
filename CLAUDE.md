# ODDCHASER — 3D cinematic production engine

This repository is the ODDCHASER production engine. It builds genuine 3D animated films with Remotion 4, Three.js and React Three Fiber. The standard production route is GitHub Actions cloud rendering; do not assume a Windows desktop, local GPU, or a local browser is available. The engine release must remain episode-independent and must not ship a publishable story, voiceover, subtitles, timing, or final video.

## Non-negotiable creative rules

- Main hero: the established pure-black Stickman silhouette, unchanged across all shots and episodes. Keep the existing face, cream crescent and facial line art. No clothes, coloured shoes, costume changes, logos, watermarks, channel name, branded intro or branded outro inside the video.
- Do not replace animation with still images, slideshows, or camera moves over static artwork. Character bodies, faces, props, vehicles, lights and environments must animate when the narration calls for action.
- Every narrated beat needs a purposeful matching visual. Use a clear mix of close, medium, wide and establishing compositions; smooth tracking, push-ins and deliberate angle changes. When a camera move is not specifically authored, `camera.move: "auto"` is pre-resolved in timeline order to a deterministic shot-size-aware move; the episode pre-pass avoids adjacent repeats despite Remotion rendering frames out of order. Never combine `auto` with an explicit camera path or placement.
- Never cut between nearly identical framings in the same set. Flow the camera continuously when the angle change is minor; make a real cut only when the shot size, angle or environment changes clearly.
- Keep characters, proportions, faces, materials and staging consistent. Never allow clipping, floating objects, intersections, frozen characters or random background dressing.
- Build locations from the procedural 3D sets in `src/sets/`. Avoid external model/font/image downloads in the runtime render path. For wide shots that need ambient population, use the optional instanced `crowd` spec (see `docs/STYLE.md`); it is deterministic, capped at 120 actors and opt-in only. Keep it behind the action and use conservative counts.
- Preserve the user's supplied narration exactly. Do not rewrite, shorten or reorder the MP3 or its script.

## Episode input contract

For each new narrated episode, create a separate workspace with `npm run episode:new -- <slug>`, then provide:

- `public/episodes/<slug>/episode.json` — the complete shot-by-shot 3D scene plan. One shot normally covers about 2.5–5 seconds. Each `vo` field contains the exact consecutive narration text assigned to that shot; concatenating `vo` in shot order must reproduce the supplied narration exactly.
- `public/episodes/<slug>/timing.json` — generated from the supplied SRT and MP3 using `node tools/cloud/timing-from-srt.mjs <slug> <srt-path> <mp3-path>`. It must contain `fps`, exact `total`, and one `shots` timing entry per `episode.json` shot, with per-shot word cues.
- The supplied MP3 stays at `assets/<slug>/voiceover.mp3` (or another explicit repository path) and is passed as `voiceover_path` to the GitHub Actions workflow. The cloud audio job uses the local Python sound-design engine to mix that MP3 with generated music, ambience and shot-cued SFX (supported cues include whooshes, impacts, footsteps, sirens, hospital monitor beeps, rain and engine beds). Do not invoke paid TTS or external voice APIs.
- The supplied SRT is the timing/transcript reference. Check its final cue against the MP3 duration with `ffprobe`; do not guess the duration.

## Reusable world locations

`src/sets/episodeLocations.tsx` provides the following registered procedural 3D locations:

- `apartmentNight`
- `showroom`
- `penthouse`
- `privateJet`
- `neighborhoodRestaurant`
- `hospitalCorridor`
- `hospitalExterior`

Use the set marks and camera suggestions in each set's `description`. These environments are reusable procedural sets, not episode-specific assets. Add new sets in code only when an incoming story needs a location not already covered.

## Local typography and offline rendering

- Do not import `@remotion/google-fonts` or make any `fonts.googleapis.com` / `fonts.gstatic.com` requests. The engine uses local/system font stacks.
- GitHub Actions installs Liberation and DejaVu font packages before rendering. Prefer those stacks and system fallbacks; never block a render waiting for a remote font.
- The Three.js canvas defaults to DPR 1 while retaining 1920×1080 output, antialiasing and soft shadows. The renderer explicitly uses sRGB output and PCF soft shadow maps; the cinematic lighting rig adds restrained fill/rim sources without changing the established toon look. Do not lower final output resolution to compensate for CPU limits.

## Cloud production workflow

The supported render route is `.github/workflows/render-episode.yml`.

Before triggering it:

1. Commit the engine, `episode.json`, the supplied MP3 and SRT to the repository's `main` branch.
2. Generate `timing.json` from those exact audio/subtitle files with `node tools/cloud/timing-from-srt.mjs <slug> <srt-path> <mp3-path>`.
3. Run `node tools/cloud/validate-episode.mjs <slug> <mp3-path> <srt-path>`, `npm run typecheck`, `npm test`, and `node tools/qa.cjs audit <slug>` when dependencies are available. Fix all blocking errors before rendering.
4. Commit `timing.json` and all episode plan updates to `main`.
5. From GitHub on mobile, open the repository → **Actions** → **ODDCHASER — Render full episode** → **Run workflow**. Enter the episode slug (folder name under `public/episodes/`), the MP3 path and the matching SRT path, then run it.
6. The workflow builds the voice/music/ambience/SFX mix locally with the included Python audio engine, renders 12 contiguous frame ranges on separate Ubuntu workers, joins them, muxes the exact-length mix as AAC, verifies it against the original MP3 and timeline, then uploads a `REVIEW-CANDIDATE` bundle.
7. Download `ODDCHASER-<slug>-REVIEW-CANDIDATE`, watch the complete video with sound and inspect all QC/contact-sheet evidence. The video artifact is not automatically committed into the Git repository.
8. Only after all QC warnings are resolved and human review is clean, use `ODDCHASER — Approve reviewed episode` to produce `ODDCHASER-<slug>-APPROVED-FINAL`.

Do not create a placeholder workflow or replace the real workflow with GitHub's sample `manual.yml`. Never claim success because a workflow file exists: inspect the actual Actions run, review-candidate bundle and approved artifact.

## Rendering constraints and fallbacks

- GitHub-hosted standard runners are CPU-based, not GPU render nodes. The workflow uses independent workers to avoid the small single-process sandbox limits seen in interactive sessions.
- If a shard fails, inspect its actual Actions log and fix the cause. Rerun failed shards only where possible; do not repeat dependency installation/debugging that already succeeded without evidence.
- Do not silently lower 1080p, delete animation, or replace complex scenes with stills to force completion.
- The assembly script refuses to deliver when the joined video duration and MP3 duration do not match the declared timeline. Fix `timing.json` rather than cutting/stretching narration silently.

## Project commands

- `npm run typecheck` — TypeScript project check.
- `npm test` — engine self-tests.
- `node tools/qa.cjs audit <slug>` — shot/camera/continuity audit.
- `node tools/review.mjs <slug>` — visual review materials.
- `node tools/build-episode.mjs <slug>` — local single-machine render fallback only; GitHub Actions is the primary route for a full long episode.

Read `docs/STYLE.md`, `docs/story/STORY_BLUEPRINT.md`, and `docs/review/REVIEWER_BRIEF.md` before writing or reviewing an episode. Keep the user's established hero and camera-flow rules above all legacy template notes.


## Zero-cost engineering and release safety (mandatory)

- Keep the production workflow free of paid APIs, usage-based AI services, paid model endpoints, and mandatory third-party accounts. Do not add Gemini, Meshy, hosted inference, or any API key dependency unless the project owner explicitly changes this rule.
- Prefer the existing deterministic Three.js/React Three Fiber/Remotion/FFmpeg/Python pipeline and free local tools. GitHub Actions minutes and artifact storage still have account-plan limits; do not describe them as unlimited.
- Before changing render-affecting code, inspect the relevant scene, actor, camera, environment, and QC implementations. Make a small reversible patch; do not replace the renderer or discard existing assets.
- Run `npm run deps:verify`, `npm run qc:assets`, `npm run typecheck`, `npm test`, the episode validation, the shard self-tests, and the browser-backed scene audit where the environment supports them. Report every skipped check explicitly.
- Never describe a build or video as “100% error-free” based only on static tests. The render must pass media QC, frame decode, visual signal analysis, and contact-sheet inspection. A human must watch the complete MP4 with sound before the approval workflow is used.
- Do not place credentials, API tokens, `.env` files, or private keys in source, workflow logs, generated reports, or artifacts. Use least-privilege workflow permissions.
- The render artifact is a `REVIEW-CANDIDATE`, not a publishable final. Only the separate `ODDCHASER — Approve reviewed episode` workflow can create the `APPROVED-FINAL` artifact after zero-warning QC and an explicit human-review attestation.

## Universal library / capability guard (V4)

- Before drafting any episode, read `docs/UNIVERSAL_LIBRARY.md` and `data/engine/universal-library.json`. Use only set IDs, palette IDs, character IDs, poses, expressions, props, camera moves, overlays and SFX that are registered there.
- Never invent an environment ID because a story asks for a new place. If the required place is not registered, report it as a missing environment pack and implement a real 3D set module first; do not silently substitute an unrelated scene.
- A new environment is complete only when it has actual 3D geometry/materials, deterministic dressing, useful camera views, named marks, safe room/camera/furniture bounds, correct palette references and regression coverage.
- Keep the universal catalogue and runtime registries synchronized. Run `npm run qc:universal`; it is part of `npm test` and fails on catalogue/runtime drift.
- Preserve the hero identity and original narration audio. Never add paid APIs, paid model calls or network-dependent assets to the render path.
- Automated QC is a blocker detector, not a guarantee of perfect visuals. Always render a review candidate and require full human review before release.

## Universal V4 contract (current)

- V4 is the current source baseline. Read `ODDCHASER_UNIVERSAL_ENGINE_V4_CHANGELOG.md`, `ODDCHASER_UNIVERSAL_ENGINE_V4_VERIFICATION.md` and `docs/UNIVERSAL_LIBRARY.md` before proposing another architecture rewrite.
- Current catalog checks verify 55 environment IDs/presets and 47 prop types with renderer cases. The 24 added procedural worlds are stylised low-poly sets; do not describe them as photorealistic.
- New episode first-pass: `node tools/production/auto-director.mjs <slug> <srt-path> [--title "..."] [--force]`. This is deterministic keyword-based planning, not an LLM. Never enable `--force` casually: it replaces that episode's `episode.json`.
- Safe metadata repair: `node tools/production/repair-episode.mjs <slug>`. Read its report; unresolved IDs are blockers, not invitations to invent substitutions.
- Render workflow accepts `episode_slug`, `voiceover_path`, `subtitle_path` and `auto_direct`. Use `auto_direct=false` for hand-authored plans; set it true only to create/replace a plan from the SRT.
- Every release remains a review candidate until the complete MP4 is watched with audio and its QC/contact sheets are inspected. Do not approve on static tests alone.
- Preserve zero-cost constraints and the original MP3. Do not add a paid API, external inference endpoint, hosted asset dependency or GPU requirement.


## V7 episode-independence rule

- Do not add any episode-specific script, dialogue, MP3, SRT, mix, timing, thumbnail, or final video to the engine release.
- Create new episode folders only under `public/episodes/<slug>/` and matching inputs under `assets/<slug>/` after the project owner starts that episode.
- `tests/fixtures/engine-validation/` is synthetic regression material only. It must never contain real narration, dialogue, or publishable story content.
- Use `V7_START_HERE.md` as the current source of truth for the generic workflow; older episode-specific handoff documents are retired.
