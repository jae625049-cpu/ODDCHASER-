# ODDCHASER ULTIMATE ENGINE V2 — Change Log

## Release intent

This V2 package is an incremental upgrade of the existing ODDCHASER production project. It preserves the current React Three Fiber + Three.js + Remotion + FFmpeg architecture and the existing GitHub Actions production route. It does not replace the engine or alter the established hero identity.

## Implemented in V2

### 1. Deterministic cinematic camera planner

- Added `src/episode/camera-plan.ts`.
- Added `camera.move: "auto"` to the camera type and episode validator.
- Added shot-size-aware move selection for establishing, wide, full, medium, close, extreme-close and insert shots.
- Selection is seeded by stable shot IDs; the same episode produces the same plan.
- Added an episode-level pre-pass in `src/episode/Episode.tsx` so all automatic moves are resolved in timeline order before Remotion renders any frame. This matters because Remotion may render frames out of order.
- Adjacent auto moves are varied where the available camera-move bank permits it. Explicitly authored camera moves remain unchanged.
- `auto` is rejected when combined with a custom camera path or explicit position/target, because those shots must retain their authored camera choreography.
- Episode 001 now marks its 105 3D shots for automatic shot-aware camera motion; original shot sizes, angles, framing targets and per-shot amounts are preserved.

### 2. Optional instanced background-crowd system

- Added `src/engine/crowd-layout.ts` and `src/engine/CrowdField.tsx`.
- Added an optional `crowd` specification to `Shot3D`.
- Crowd placement is deterministic, uses instanced meshes, and does not add a runtime dependency or network request.
- Count is clamped to 0–120; dimensions, scale and clothing colours are normalized before geometry is allocated.
- Supports restrained idle motion and simple background walking.
- This system is opt-in; it is not injected into Episode 001 blindly, so the main action, camera paths and location continuity are not accidentally obstructed.

### 3. Subtle cinematic lighting and render-output controls

- Added restrained directional fill and rim lights plus a low-intensity practical point light for palettes with lit windows.
- Added a very small deterministic time-based practical-light variation.
- Explicitly set the Three.js output colour space to sRGB, keep the existing toon palette free of tone mapping, and set the shadow map to PCF soft shadows.
- Existing key light, sky, fog, custom rim treatment and palette design are retained.
- This is a restrained enhancement, not a claim of full path-traced global illumination, screen-space reflections or volumetric rendering.

### 4. Quality gates and regression tests

- Added `tools/qc/camera-plan-selftest.cjs`, including a regression check against all 105 Episode 001 shots.
- Added `tools/qc/crowd-layout-selftest.cjs` for deterministic placement, safe caps, valid palettes and empty crowds.
- `npm test` now includes both tests.
- The continuous quality workflow and render preflight use the expanded test suite.
- The episode validator now accepts `camera.move: "auto"` and checks invalid crowd specifications and incompatible automatic-camera/path combinations.
- Cinematic analysis reports the resolved camera-move distribution instead of treating every automatic move as the literal word `auto`.

## Zero-cost policy

- No Gemini, Meshy, paid LLM endpoint, paid TTS, paid image/video API, API key or usage-credit dependency was added.
- No new npm dependency was introduced for these V2 features.
- Blender, Three.js, Remotion, FFmpeg and Python remain the existing/free production building blocks. Blender is not added as a mandatory GitHub Actions dependency.
- GitHub Actions minutes, artifact storage, job duration and concurrency remain limited by the repository's GitHub plan; zero-cost does not mean unlimited.

## Verification performed in this editing environment

The following checks completed successfully:

- Camera planner self-test: PASS — deterministic output, shot-size-aware move banks, authored moves preserved, timeline pre-pass and no adjacent auto-move repeats across all 105 Episode 001 shots.
- Crowd layout self-test: PASS — deterministic layout, 120-person cap, clamped dimensions/scale, safe palette filtering and zero-count handling.
- Cinematic metadata analysis: PASS — 105 3D shots, 0 metadata errors, 0 editorial review notes. The analyzed automatic-move distribution is recorded by the QC report.
- Master static QC: TECHNICAL PASS — 105 shots, 0 static errors, 0 warnings. This is not a video-release approval.
- Asset integrity: PASS — 16 checks, including 105 unique shot IDs, 60 FPS, 105 timing entries, 209 ordered SRT cues, narration file signature and 100% transcript-token coverage.
- Episode validation: PASS — 105 shots, 396.930563-second voiceover, 396.931-second timeline, 1920×1080 at 60 FPS, 23,816 frames.
- Furniture layout self-test: PASS — 79 support anchors, 0 unanchored seated poses, 0 blocked exits, 0 anchor collisions and 0 missing stand-up transitions.
- Smart layout: PASS — 13/13.
- Scene repair regression: PASS.
- Pipeline invariants: PASS — 12 contiguous render shards and expected frame ranges.
- Shard manifest self-test: PASS.
- Shard-pool self-test: PASS.
- Synthetic FFmpeg shard assembly integration: PASS.
- Python source compile check: PASS.
- Syntax transpilation of the changed TypeScript/TSX source files: PASS — no syntax diagnostics.

## Checks not completed here

- `npm ci` did not complete before the local command timeout. The incomplete `node_modules` directory was removed from this release package. Consequently, dependency-backed semantic TypeScript checking (`npm run typecheck`), the full Remotion/browser self-test, the full browser scene audit and a real Chromium smoke render were not completed in this editing environment.
- No new complete 23,816-frame episode MP4 was rendered in this environment.
- No GitHub Actions run was started, because this workspace has no authenticated connection to the user's repository.
- No human watch-through of a newly rendered V2 MP4 has happened yet.

## Release status

This is a V2 production candidate with implemented camera-planning, crowd and lighting improvements plus expanded deterministic QC. It is **not certified as 100% error-free or visually superior until GitHub Actions completes the dependency-backed checks, a new review-candidate MP4 is rendered, and the complete video is watched with sound**. The existing approval workflow remains the final gate.
