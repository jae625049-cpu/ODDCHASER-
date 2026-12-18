# ODDCHASER UNIVERSAL ENGINE V5.0 — Engineering Report

## What changed in this build

1. **Room-aware story camera planning** (`tools/production/lib/story-director-core.mjs`)
   - The deterministic story director no longer requests an `establishing` camera inside a bounded room; it uses a contained wide master instead.
   - Interior wide/full shots use a 72° lens, medium shots 62°, and close shots 48°.
   - Camera motion amount is capped for bounded rooms to reduce large camera excursions.
   - Outdoor planning is unchanged.
2. **Episode 001 overlay repair** (`public/episodes/<slug>/episode.json`)
   - Removed the known face-obscuring label from shot 7 only. Other repeated labels and story content remain intact.
3. **Indoor environment geometry pass** (`src/sets/worldPacks.tsx`)
   - Enhanced the shared room shell with layered skirting, structural pilasters, ceiling coffers, ceiling light panels, and floor inlays.
   - These details are actual 3D meshes and apply to the world-pack interiors that use `RoomShell`.
4. **Regression gate**
   - Added `tools/qc/room-aware-director-selftest.mjs` and wired it into `npm test` plus `npm run qc:room-aware`.
5. **Versioning**
   - Package version is now 5.0.0.

## Verification performed in this delivery workspace

- `node --check tools/production/lib/story-director-core.mjs` — PASS.
- `node --check tools/qc/room-aware-director-selftest.mjs` — PASS.
- `node tools/qc/room-aware-director-selftest.mjs` — PASS (2 bounded-interior sample shots; shot 7 overlay regression).
- JSON parse of `package.json`, `package-lock.json`, and Episode 001 — PASS.
- The archive's pre-existing `node_modules` directory is incomplete (1.8 MB; `@remotion/bundler` and `three` are absent). `npm ci` timed out in this workspace. Therefore full `npm test`, TypeScript typecheck, browser audit, and Remotion rendering could not be executed here.

## Explicitly not certified / still requiring full dependency + visual run

- Four seated-foot `furniture-grounding` errors reported in V4.2 (shots 8, 25, 51, 96). The uploaded audit says a naive pelvis lift breaks seat-height invariants. This build does not conceal or downgrade those errors; a rig/seat IK correction still needs a real frame render and FK-based regression test.
- The remaining nine pose/camera snap warnings from the V4.2 report were not certified as resolved.
- The new camera rule has a focused deterministic self-test, but the complete 40-warning browser audit must be rerun with Remotion dependencies installed. It is not claimed to be zero-warning yet.
- The environment pass adds structural depth to shared indoor shells; it does not turn every one of the 24 world-pack sets into photoreal/PBR environments. Most remain stylised procedural 3D and need per-set prop/material/lighting passes and visual review.
- No full Episode 001 MP4 was rendered in this workspace. No final-render, audio mux, 48 kHz stereo, or visual-frame approval is claimed.

## Required release gate before production approval

Run `npm ci`, `npm test`, `npm run typecheck`, the Episode 001 browser audit/preflight, and a complete render on the target Colab/GitHub runner. Inspect a contact sheet and full video. Release approval requires zero critical scene errors, no face/prop occlusion, no foot penetration, and verified 1920×1080 60 fps video with correctly muxed audio.
