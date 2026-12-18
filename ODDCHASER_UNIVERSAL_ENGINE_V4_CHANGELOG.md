# ODDCHASER Universal Engine V4 — Changelog

Release date: 2026-12-16

## Implemented

### Reusable 3D environments
- Added 24 procedural Three.js environments in `src/sets/extendedWorlds.tsx` and connected them to the indoor/outdoor runtime registries.
- The runtime/catalogue now verifies 55 environment IDs and 55 environment presets.
- Added/expanded environment asset metadata and deterministic preset variants.
- These added worlds are stylised low-poly geometry built with the project's existing primitives. They are not photorealistic scanned assets or externally downloaded models.

### Reusable scene assets and libraries
- Added/verified metadata for 47 prop types, with an explicit runtime renderer case for every registered prop.
- Added/verified cast, pose, expression, camera, acting, overlay, VFX and sound capability registry links.
- Updated the shot-language, director-rule and asset catalogues.

### SRT-driven first-pass director
- Added `tools/production/auto-director.mjs`.
- Groups SRT cues into narrative beats, preserves cue text, and selects registered environments, marks, palettes and shot suggestions using deterministic Arabic/English keyword rules.
- It does not call a paid API, an LLM endpoint or a TTS service. It is a first-pass rule-based planner, not a semantic AI filmmaker.

### Safe structural repair
- Added `tools/production/repair-episode.mjs`.
- Repairs a limited set of safe metadata issues, backs up changed input and reports unknown IDs as blockers. It does not invent assets or repair creative/geometry issues.

### Reusable production pipeline
- Generalised the render workflow to accept episode slug, original MP3 path, SRT path and an optional auto-direct switch.
- Carries the validated episode and timing files to downstream jobs.
- Generalised the approval workflow and fixed the release gate to read slug-specific render and full-frame QC reports.
- Added catalogue and end-to-end source-pipeline regression tests.

## Compatibility and cost policy
- Keeps Remotion 4, Three.js, React Three Fiber, FFmpeg, Python and GitHub Actions CPU rendering.
- No new paid API, usage-based inference, GPU requirement or remote asset service was introduced.
- Existing MP3 remains the source narration. The production mix may decode/process it for mastering, but the source file itself is not rewritten.

## Important limits
- The auto-director is deterministic keyword logic; human direction is still necessary for metaphor, story nuance and visual quality.
- Procedural sets are stylised, not photorealistic.
- Structural repair is intentionally conservative.
- Code-level tests cannot certify the final film's aesthetics. A full GitHub Actions render, frame/QC review, contact-sheet inspection and human watch-through are still required.
