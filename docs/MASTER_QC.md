# ODDCHASER Master Quality Control

## Scope

The QC stack is a layered, offline-first quality system. It combines deterministic geometry checks, scene-timeline simulation, media-stream validation, frame-sampled signal analysis and human review artifacts. It is deliberately not described as a neural AI model: the smart layout solver is deterministic geometry/rules code and makes no paid model/API calls.

## Smart scene-aware overlay layout

- `src/episode/smart-layout.ts` estimates conservative screen rectangles for stats, stopwatches, titles, news bars, captions, counters, labels and HUD lists.
- Candidate placements are scored against safe-frame margins, actor body bounds, face bounds, other overlays and the authored preferred anchor.
- Projected speech/thought bubbles also reserve screen space so a financial/news graphic cannot silently cover dialogue.
- The same solver is used by the Remotion overlay renderer and by the browser-backed scene audit.
- The renderer uses stable projected bounds from representative shot moments so a label does not jump between corners every frame.
- `tools/qc/smart-layout-selftest.cjs` tests preferred-anchor retention, subject/face avoidance, overlay separation, safe margins, bubble reservations and deterministic output.

## Scene and editorial QC

- The existing `tools/qa.cjs audit` runs the engine's browser-backed scene simulation and audits shot frames for camera bounds, framing, grounding, actor collisions, continuity, word cues and motion.
- The scene audit additionally checks smart overlay geometry at 4 samples/second using the same layout solver as the renderer. Any face or overlay collision is a blocking error; subject-overlap warnings also block preflight.
- `tools/qc/cinematic-analysis.cjs` reports cast references and repeated shot-size/static-camera patterns. It is deterministic editorial assistance, not an autonomous creative director; its notes are review prompts rather than automatic story changes.

## Text and graphic safeguards

- Stat values and labels use bounded widths and responsive font fitting.
- News bars constrain the entire lower-third to a single safe width; the headline wraps inside the width remaining after its tag.
- Labels accept the layout solver's maximum width, shrink to fit and can wrap rather than silently overflowing.
- Stopwatch values are placed inside the safe horizontal frame and have a bounded value strip.
- Long title subtitles are fitted to the safe width and can wrap.
- Counter and HUD-list overlays are handled explicitly rather than falling through an unrendered case.
- Static Master QC flags malformed characters, unsupported long stat payloads, suspect overlay timings and simultaneous overlays occupying the same coarse zone.

## Final media QC

`tools/qc/master-qc.cjs <episode.json> <final.mp4> [report.json]` checks:

- 1920x1080, exactly 60/1 average and nominal video rate, H.264 and yuv420p.
- Decoded frame count equals `ceil(timing.total * 60)` and the container duration matches the frame timeline.
- AAC audio, 48 kHz, stereo and audio duration close to the episode timeline.
- Full-file decode with FFmpeg black-interval, freeze-interval and silence-candidate detectors.
- The report distinguishes technical success from approval. `releaseReady` remains false until a human review is explicitly recorded with `--human-reviewed` and there are no warnings/errors.

`tools/qc/contact-sheet.mjs` decodes the final video once and produces two timeline samples per second, mapped to shot IDs and timestamps. In that same decode pass it records luminance statistics into `visual-signal.json`. These samples and signal metrics are review aids; they do not prove every frame visually perfect.

## Production workflow

The repository-root workflow supplied as `ONE_CLICK_PRODUCTION.yml` extracts `ODDCHASER_EP001_PRODUCTION.zip`, installs pinned dependencies on GitHub runners, validates timing, runs tests/typecheck/browser scene audit/Chromium smoke render, builds and validates audio, renders 12 shards, assembles the MP4, performs final QC, and uploads the MP4 plus reports and contact sheets.

## Honest release policy

No finite automated system can guarantee zero possible artistic or visual defects. A technical PASS means implemented hard checks passed; it is not visual approval. Publish only after GitHub Actions passes and a person reviews the final MP4, contact sheets, signal report and audio. The intended target is zero known critical defects at release.


## Furniture seating and controlled character motion

- Sofa and aircraft seat geometry was rebuilt at realistic sitting heights; furniture registry surfaces now match the visible seat cushions.
- Episode 001's apartment sofa, penthouse sectional, private-jet seats, diner chairs and hospital beds have explicit support zones. All 79 supported actor placements are statically checked against those zones.
- Supported actors lock pelvis/leg posture to the support pose while upper-body expression keys remain available. Movement paths cannot run while the seat anchor is active.
- Stand-up transitions ease the pelvis/legs to a standing pose while moving along a furniture-specific exit vector. The exit is checked in world space against the support and other furniture footprints.
- Idle and speech layers no longer swing arms automatically; arm action must come from authored pose keys. Only small deterministic breathing/head punctuation remains.
- The renderer scene audit additionally checks seat height, body support, supported feet/floor clearance and collision with separate furniture.

## Furniture seating and locomotion safety

- Episode 001 seat/bed/sofa anchors are declared explicitly with furniture ID, kind, world-space seat surface height and clear stand-up exit.
- `tools/qc/furniture-layout-selftest.cjs` checks all 79 supported actor instances, mesh/metadata seat-height matching, unanchored seated/lying poses, support footprint, stand-up exits, unsupported actor/furniture overlaps and seated-to-standing transition coverage.
- The actor rig locks pelvis and legs while a seat support is active; authored upper-body acting can continue. Idle and dialogue overlays no longer add arm swings.
- The final scene audit checks support height, locomotion lock, furniture overlap and shoe grounding at frame samples. A browser-backed full audit remains mandatory before production approval.


## Latest scene-audit regression fixes

- `ActorState.groundY` records the floor/support root before the mesh sole-lift correction; shot-to-shot blends interpolate this baseline, preventing a second grounding lift. The generic floor audit now compares against `groundY` and excludes actively supported sitters, which have dedicated mattress/seat checks.
- Four near-identical views previously marked as hard cuts now use the authored `flow` transition to avoid a false jump cut.
- The paired restaurant close-ups now use medium framing, chest-level focus and a wider field of view while retaining both story targets.
- Smart Layout scans a deterministic 3-column / multi-row safe-frame grid at progressively smaller scales. All overlay renderers now receive the solved width/scale so the browser output matches the solver's geometry.
- Financial stat boxes, titles, labels, stopwatch values, news lower-thirds, captions and HUD lists are fitted to their actual placement rectangle.
- `tools/qc/scene-repair-selftest.cjs` guards the camera, ground-height, renderer-fit and authored-only arm-motion regressions in CI.

## Source integrity and human release promotion

- `tools/qc/asset-integrity.mjs` checks Episode 001 source assets, unique shot IDs, 60 FPS timing, shot continuity, timing/episode shot-count agreement, repository-contained narration paths, SRT cue order/content, and the MP3 signature. It writes `out/<slug>/asset-integrity.json`.
- `.github/workflows/quality-gates.yml` runs the source, type, regression, shard and dependency-advisory checks on pushes/pull requests. It supports both an extracted source tree and the ZIP-only repository layout.
- The render workflow publishes `ODDCHASER-<slug>-REVIEW-CANDIDATE`, never an automatically approved final. It includes the MP4, render metadata, technical QC reports, soundtrack report and 2-frames-per-second contact sheets.
- `.github/workflows/approve-episode.yml` requires the exact human-review confirmation phrase and refuses promotion if Master QC has any error/warning, render metadata is not verified, full-frame QC is not PASS, or review sheets are missing. It writes a SHA-256 digest and a human-review attestation into the approved bundle.
- These gates strengthen reliability and traceability; they do not provide semantic AI understanding of every rendered pixel, acting beat, narrative choice or aesthetic decision.


## Universal environment and capability registry

- `data/engine/universal-library.json` documents the registered scene, palette, character, pose, expression, prop, camera, VFX, overlay and SFX identifiers.
- `tools/qc/universal-library-selftest.mjs` cross-checks the catalogue against the source registries and rejects missing/stale IDs, invalid palette references and render-profile drift.
- The universal library test is part of `npm test`; it does not claim that every possible environment is implemented. The catalogue explicitly distinguishes registered environments from environments that still require a real 3D content pack.
- Thirteen additional procedural scene components are registered in `src/sets/worldPacks.tsx`. These are stylised 3D sets composed from shared toon geometry; the underwater scene, for example, is not a fluid simulation. `tools/qc/world-pack-selftest.mjs` checks that each new pack is wired into the runtime registry and defines its component, palette, marks and description.

## Universal V4 production systems

- The universal catalogue is checked against 55 runtime environment IDs, 55 environment presets, 47 scene-prop types, palette IDs, cast/pose/expression registries and source paths.
- `tools/production/auto-director.mjs` converts an SRT into a deterministic first-pass shot plan. It uses ordered English/Arabic keyword rules and registered set/mark/palette IDs; it is not a generative AI director. `tools/qc/production-engine-selftest.mjs` runs the SRT → shot-plan → timing → source-validation path and checks that the master MP3 hash is unchanged.
- `tools/production/repair-episode.mjs` performs safe structural repairs only, saves a backup and reports unknown story references as blockers rather than guessing replacements. `tools/qc/episode-repair-selftest.mjs` checks both safe repairs and blocker behaviour.
- `.github/workflows/render-episode.yml` accepts an episode slug, MP3 path and SRT path, and can optionally generate a first-pass episode plan. It distributes both the validated episode JSON and timing JSON to the independent audio/render/assembly jobs.
- These additions improve reusability but are not a guarantee of an end-to-end successful GitHub Actions render until the V4 workflow itself has completed successfully. The 24 added environments are stylised procedural low-poly sets, not photorealistic marketplace-grade assets.
