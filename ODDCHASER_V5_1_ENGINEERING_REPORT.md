# ODDCHASER UNIVERSAL ENGINE V5.1 — Engineering Update

## Changes made in this pass

### 1. Seated-foot correction (new runtime change)
- Added deterministic, seat-aware knee correction in `src/engine/actor.ts`.
- The correction evaluates the same forward-kinematics skeleton used by the renderer and audit.
- It adjusts knee flexion only, independently for left/right legs, while the actor is fully seated.
- The pelvis remains anchored to the registered seat surface; the correction does not lift the pelvis or weaken the furniture-height invariant.
- The existing scene audit remains active and still reports sole penetration; no errors were downgraded or suppressed.
- Added a dynamic engine self-test covering seat heights 0.50/0.58/0.62 m and adult/tall/short actor scales in `src/episode/selftest.ts`.
- Added a static regression gate covering the four historically reported shots (8, 25, 51, 96).

### 2. Interior environment geometry pass
- Extended the shared 3D room shell used by the procedural world packs with additional side-wall recessed bays, layered architectural trim, ceiling cross-beams, and a second row of recessed light meshes.
- These are actual 3D meshes and are deterministic; no image planes or pre-rendered backgrounds were substituted.
- The engine remains stylized procedural 3D, not photorealistic PBR. Individual set dressing and visual sign-off remain necessary.

### 3. Regression-test maintenance
- Updated `scene-repair-selftest.cjs` to validate the actual nine-offset bounded camera search and the final interpolated-camera residual safety check. The old assertions described an earlier five-offset implementation and were stale.
- Added `qc:seated-ik` and placed the static seating regression gate at the beginning of `npm test`.
- Version advanced to 5.1.0.

## Checks executed in this workspace

PASS:
- `tools/qc/smart-layout-selftest.cjs` — 13/13.
- `tools/qc/seated-ik-static-selftest.mjs` — 10/10.
- `tools/qc/scene-repair-selftest.cjs`.
- `tools/qc/camera-plan-selftest.cjs`.
- `tools/qc/crowd-layout-selftest.cjs`.
- `tools/qc/universal-library-selftest.mjs` — 22/22.
- `tools/qc/world-pack-selftest.mjs` — 15/15.
- `tools/qc/asset-catalog-selftest.mjs` — 7/7.
- `tools/qc/episode-repair-selftest.mjs`.
- `tools/qc/room-aware-director-selftest.mjs`.
- `tools/qc/furniture-layout-selftest.cjs` — 79 support anchors, 0 static layout failures.
- `tools/qc/asset-integrity.mjs <slug>` — 16/16.
- `tools/qc/cinematic-analysis.cjs` — 105 shots, 0 metadata errors, 0 editorial notes.
- TypeScript/TSX transpile syntax — 75 files, 0 syntax diagnostics.

## Blockers / not certified

- `npm ci --ignore-scripts --no-audit --no-fund` timed out in this workspace. The extracted `node_modules` tree is incomplete: `@remotion/bundler`, `esbuild`, React/Three type packages and other packages are not usable.
- Therefore full `npm test` stops at `tools/qa.cjs selftest` because `@remotion/bundler` is missing. The production-engine/story-director/episode-registry dynamic tests and semantic `npm run typecheck` could not complete.
- The new dynamic seat-IK regression is added to the engine self-test but could not execute here because the TypeScript bundling dependency (`esbuild`) is absent. The static gate passed; runtime FK behavior is not certified until the dependency-backed self-test runs.
- No Remotion browser audit or complete MP4 render was performed in this workspace.
- The V4.2 camera/pose snap warnings and story-generator warning count are not claimed resolved by this update.
- The 24 procedural worlds are still stylized procedural 3D; this pass improves shared interior shells but does not constitute a complete photoreal asset rebuild or human visual approval of every world.

## Required final release gate

On a runner with network/dependency access:
1. `npm ci`
2. `npm run typecheck`
3. `npm test`
4. `npm run qc:furniture`
5. `npm run ep:smoke` and the browser-backed full episode audit
6. Full 12-shard render, assembly, full-frame media QC, contact-sheet review, and human playback review.

Release is not approved until the exact V5.1 archive passes the complete dynamic scene audit and the new Episode 001 MP4 is inspected. This report does not claim zero defects or production approval.
