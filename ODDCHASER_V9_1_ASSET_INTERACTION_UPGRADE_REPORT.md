# ODDCHASER V9.1 — Procedural Asset & Interaction-Staging Upgrade

## Basis
Updated directly from the supplied V9.0 Cinematic World System project. This is an incremental update; V9.0 environment registrations and existing scene systems were retained.

## Implemented

### Reusable procedural prop builders
Added deterministic builders in `src/sets/cine/layout.ts`:
- `door`: framed door leaf, handle detail, conservative collision solid.
- `monitor`: display, bezel, stand and base.
- `cabinet`: cabinet body, door seams and handles, collision through the shared block builder.
- `ceilingFixture`: recessed fixture geometry and capped practical-light contribution.
- `crate`: detailed crate panels and collision through the shared block builder.

Integrated these into existing environments:
- Doomsday bunker: reinforced blast-door detail, modular supply crates, command monitors.
- Family home: cabinet and doorway detailing.
- Office: reusable monitor assemblies at workstations.
- Hospital ward: reusable monitor assemblies at bedside stations.

### Asset catalog and interaction contract
Added `data/engine/procedural-asset-library.json` documenting implemented builders, material families, semantic affordances, and limitations. This is an engine-native procedural library, not an external GLB/FBX collection.

### QC
Added `tools/qc/procedural-asset-selftest.mjs` and `npm run qc:procedural-assets`.
Updated package and lock versions to `9.1.0`.

## Executed checks
- Procedural asset self-test: PASS (5 implemented builders; 5 catalog entries; 3 target environments registered).
- World expansion static self-test: PASS (28 registered environments; 3 new templates; 3 director routes).
- Package-lock refresh: PASS (offline, package-lock-only).

## Not verified in this environment
- TypeScript typecheck and React/Three.js compilation: dependencies are not installed.
- Browser-backed Remotion render and visual inspection: NOT RUN.
- Full physical character interaction, hand grasping, animated door opening, navigation and collision validation: NOT IMPLEMENTED / NOT VERIFIED. Affordances are staging metadata and geometry/collision support only.
- Full regression suite: NOT RUN because required packages (including TypeScript/Remotion) are absent.

## Honest scope
This upgrade adds useful procedural scene props and staging affordances. It does not claim photorealism, true physics interactions, or a ready-made scanned 3D asset marketplace. A browser render and human visual review remain required before production approval.
