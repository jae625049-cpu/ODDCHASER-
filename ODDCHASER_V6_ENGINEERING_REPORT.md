# ODDCHASER UNIVERSAL ENGINE V6.0 — Engineering Build Report

## Purpose
V6.0 adds a controlled review-render stage and a strict pre-render gate so production can no longer jump directly from partial static checks to a full-quality render. Existing story, actor, camera, world-pack, effects, audio, and shard-render systems are retained.

## Implemented in this build

### 1. Full-episode preview renderer
- Added `tools/production/preview-render.mjs`.
- Renders the selected episode at half scale (960x540), H.264, 60 FPS.
- Validates the resulting MP4 with `ffprobe` (codec, dimensions, frame rate, duration, and audio-stream presence).
- Writes a preview manifest with the output metadata and explicitly marks it as requiring human review.
- Supports `--muted` for silent review renders.

### 2. Strict pre-render gate
- Added `tools/production/pre-render-gate.mjs`.
- Validates episode/timing shot counts, 60 FPS, positive duration, timeline continuity, final timeline end, and narration presence.
- Runs 12 existing deterministic suites: layout, seated IK static regression, camera plan, crowd layout, universal library, world packs, asset catalog, scene repair, furniture layout, episode asset integrity, cinematic analysis, and room-aware director.
- Stops on the first failed suite; never suppresses or downgrades errors.
- Writes `out/qc/<slug>-pre-render-gate.json`.

### 3. Regression coverage and release metadata
- Added a production-gate self-test (5 assertions).
- Added npm commands for preview rendering, pre-render QC, and the new self-test.
- Updated package and lockfile version to 6.0.0.
- Existing 55 registered environments / 24 extended procedural 3D worlds / 47 prop renderers remain connected.

## Verification performed in this workspace

PASS:
- New production-gate self-test — 5 assertions.
- Pre-render gate — 12/12 deterministic suites passed.
- Smart layout — 13/13.
- Seated IK static regression — 10/10.
- Camera plan, crowd layout, universal library, world packs, asset catalog, episode repair, room-aware director.
- Furniture layout — 79 support anchors, 0 static layout failures.
- Asset integrity — 16 checks, 0 failures.
- Cinematic analysis — 105 shots, 0 metadata errors, 0 editorial review notes.
- Shard manifest, shard pool/resume, and FFmpeg assembly self-tests.
- JavaScript syntax checks for new production scripts.

## Blockers — not certified

- `npm ci --ignore-scripts --no-audit --no-fund --prefer-offline` timed out in this workspace.
- `npm test` was attempted and stopped because `@remotion/bundler` is not installed. Therefore dependency-backed dynamic engine tests and semantic TypeScript typecheck are not certified here.
- Browser-backed preview rendering was not executed because the Remotion runtime dependencies are incomplete.
- No full-resolution final MP4 was rendered or visually reviewed in this workspace.
- The 24 extended worlds remain stylized procedural 3D built from meshes; V6.0 does not claim photorealistic assets or human visual approval of every set.
- Static seated-IK checks pass, but the runtime forward-kinematics regression remains unverified until the dependency-backed self-test runs.

## Historical episode data inspected (V6)
V6 previously bundled one story-specific episode for regression checks. That content has been removed from the V7 production release. V7 keeps only a scrubbed structural QA fixture without dialogue, story text, original narration, or publishable media.

## Required production sequence
1. Install dependencies with `npm ci` on a network-enabled runner.
2. Run `npm run typecheck` and `npm test`.
3. Run `npm run qc:pre-render`.
4. Run `npm run preview:render` and watch the entire preview with audio.
5. Fix every defect found in playback/contact sheets and repeat the preview.
6. Run the full 12-shard 1080p60 render, assembly, full-frame QC, visual-signal QC, contact-sheet review, and final human playback.
7. Only approve release when all evidence required by `tools/qc/approve-release.mjs` is present and passed.

**Release status: ENGINEERING BUILD — NOT YET PRODUCTION CERTIFIED.**
