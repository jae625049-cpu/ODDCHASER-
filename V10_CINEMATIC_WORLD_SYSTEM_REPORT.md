# ODDCHASER V10.0 — Cinematic World System

## Base and scope
Built on the supplied ODDCHASER V9.1 procedural-assets package. This is an additive, episode-independent engineering update. Existing environment sets, crowd rendering, character rig, camera, and production code were retained.

## Implemented in this update
- `src/engine/world/school-world.ts`: deterministic layout planner for school hallway, classroom, library, cafeteria, science lab, gym, and campus zones. Emits reusable fixtures, staging marks, dimensions, and a crowd recommendation.
- `src/engine/world/scene-population.ts`: deterministic crowd/scene actor staging with role assignment, reserved areas, spacing checks, bounded count, and stable seeded variation.
- `src/engine/world/interaction.ts`: typed interaction vocabulary and validation for doors, seating, desks, monitors, books, phones, cabinets, food, whiteboards, and machines. This validates semantic requests; it does not itself animate physics or manipulate meshes.
- `src/engine/world/facial-expressions.ts`: reusable face presets for neutral, happy, sad, angry, surprised, scared, confused, thinking, laughing, and worried expressions, compatible with the existing `Face` type.
- Public barrel export at `src/engine/world/index.ts`.
- Added `qc:cinematic-world` static QC and appended it to `npm test`.
- Package version advanced to 10.0.0; package-lock root version synchronized.

## Verification actually run
PASS:
- `node tools/qc/cinematic-world-selftest.cjs`
- `node tools/qc/crowd-layout-selftest.cjs`
- `node tools/qc/procedural-asset-selftest.mjs`
- `node tools/qc/world-expansion-static-selftest.mjs`
- JavaScript syntax check for the new QC script.

BLOCKED / NOT RUN:
- `node tools/qc/cine-environments-selftest.mjs` could not start because `typescript` is not installed in this workspace (`ERR_MODULE_NOT_FOUND`).
- Full `npm test`, TypeScript typecheck, Remotion browser preview, GPU render, and end-to-end video render were not run because dependencies are absent. Do not treat this build as production-render certified.

## Important architecture boundary
The new scene population and interaction modules are reusable planning/validation APIs. They do not claim to provide full physical simulation, autonomous dialogue, hand-object IK, or automatic story parsing. Existing crowd renderer remains bounded by its existing 120-person `CrowdSpec`; the stadium's separate instanced crowd system remains unchanged.

## Next validation
Install dependencies with `npm ci`, run `npm run typecheck`, then `npm test`, then render representative stills for hallway/classroom/library/cafeteria/campus and one populated shot before production approval.
