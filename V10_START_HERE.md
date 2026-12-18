# ODDCHASER V10.0 — Start Here

1. Extract the ZIP.
2. Install Node.js version compatible with the project, then run `npm ci`.
3. Run `npm run typecheck`.
4. Run `npm test`.
5. Review `V10_CINEMATIC_WORLD_SYSTEM_REPORT.md` for what is implemented and what remains unverified.

New API modules are under `src/engine/world/` and can be imported from `src/engine/world/index.ts`.

This update adds school-zone planning, deterministic scene population planning, interaction validation, and facial-expression presets. It does not yet provide a physics-driven interaction runtime or certify a full Remotion render.
