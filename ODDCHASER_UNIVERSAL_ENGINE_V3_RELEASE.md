# ODDCHASER Universal Engine V3 — Zero-Cost Release

## What changed in this package

- The V2 engine source is retained: Remotion + React Three Fiber + Three.js, with GitHub Actions CPU rendering and the existing zero-paid-API policy.
- Added 13 additional procedural 3D environment sets (forest, beach, desert, mountains, farm, stylised underwater, laboratory, airport terminal, subway station, office tower, factory, museum and space station) using the shared toon-shaded geometry helpers.
- Added `data/engine/universal-library.json` as a versioned capability catalogue for the 31 registered environments, palettes, characters, poses, expressions, props, camera moves, VFX, overlays, SFX and output profile that are actually present in the source.
- Added `tools/qc/universal-library-selftest.mjs`, a Node-built-ins-only cross-check that compares the catalogue to the real TypeScript registries. It detects stale IDs, missing entries, invalid environment palette references, duplicate IDs and render-profile drift.
- Added the universal catalogue QC and the 13-pack registration contract test to `npm test`; exposed `npm run qc:universal` and `npm run qc:worlds`.
- Added `docs/UNIVERSAL_LIBRARY.md` documenting registered environments and the correct process for extending the library without silently inventing non-existent scene IDs.
- Updated package version to 3.0.0. No new third-party dependency or paid service was added.

## Registered environment coverage

The existing runtime contains 31 registered scene IDs across residential, commercial, transport, healthcare, education, urban/public, nature/public, sports and abstract/science families. The exact IDs and the limits of each set are documented in `docs/UNIVERSAL_LIBRARY.md` and the JSON catalogue.

The catalogue also names environment families that are not yet implemented as 3D scene components. They are intentionally not presented as available. A bespoke arctic world, train station, warehouse, mall, police/fire station, hotel, zoo, theme park, concert arena, spaceship, moon base or historical/fantasy world still needs its own 3D scene pack, with geometry, staging marks, materials, camera/furniture constraints and regression tests.

## Verification status

This package must not be described as 100% error-free. No new complete MP4 was rendered in this workspace, no GitHub Actions run was started, and no human watch-through of a new V3 render occurred. The V2 report itself records that semantic TypeScript checking, full browser audit and the full render were not completed in the prior workspace.

The following checks were executed successfully in this workspace: universal-library self-test (20 checks), world-pack contract test (15 checks), smart-layout, camera-plan, crowd-layout, furniture-layout, scene-repair, cinematic-analysis, asset-integrity, episode validation, shard-manifest/pool/selection/assembly tests, pipeline self-test, dependency-lock consistency and Python compile check. The existing episode static master QC reported 105 shots with zero errors and zero warnings, but correctly left the release unapproved because human review was not supplied.

The dependency-backed TypeScript semantic typecheck could not be completed here because this workspace did not have the npm dependencies installed; only TS/TSX syntax parsing was checked. No GitHub Actions run was started, no full Chromium audit or full MP4 render was completed, and no human watch-through of a new V3 render occurred. The full release gate remains: install locked dependencies, run semantic typecheck and all self-tests, run the browser-backed scene audit and smoke render, render the review candidate, pass media QC and complete human audio/visual review. The approved-final workflow remains separate.

## Zero-cost constraints

- No paid AI endpoint, hosted generation credit, subscription or new npm dependency was introduced.
- GitHub Actions usage, artifact storage, runtime and concurrency are still subject to the repository's plan limits.
- The render target remains 1920×1080 at 60 fps with H.264/yuv420p and AAC 48 kHz stereo.
- The original user-supplied voiceover must remain unchanged.
