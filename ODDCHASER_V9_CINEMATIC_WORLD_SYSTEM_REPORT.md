# ODDCHASER V9.0 — Cinematic World System Expansion

## Source baseline
Built directly on `ODDCHASER_UNIVERSAL_ENGINE_V8.1_ENVIRONMENT_FINISHING.zip` (V8.1). The reference-video analysis was used to identify reusable scene requirements, not to copy competitor designs or assets.

## Implemented changes

### 1. Three new procedural environments
- `cine_doomsdayBunker` — reinforced blast door, command consoles, status wall, supply racks, canisters, bunk beds, ceiling conduits and emergency fixtures. Named marks include `corridor`, `blastDoor`, `command`, `supplies`, `bunks`, and `storage`.
- `cine_familyHome` — living room, sofa, framed family wall, dining set, kitchen island/cabinetry, toy basket, book storage and warm practical lights. Named marks include `livingRoom`, `sofa`, `dining`, `kitchen`, `familyWall`, and `playArea`.
- `cine_celebrationHall` — raised stage, curtain/backdrop, banquet tables, chair rings, ceiling beams, chandeliers and decorative uplights. Named marks include `stage`, `centerAisle`, `leftTables`, `rightTables`, `entrance`, and `danceFloor`.

### 2. Registry integration
All three environments are registered in `data/engine/cinematic-environments.json`. The resulting registry contains 28 environments (25 existing + 3 added).

### 3. Story Director routes
Added keyword routes in `data/engine/director-rules.json` for bunker, family home and celebration hall, including English and Arabic keyword variants. Also added a language/classroom route and a restaurant/cafe route to make better use of existing environments. Director remains deterministic and keyword-based; ambiguous language still requires human review.

### 4. Reusable semantic asset catalog
Added `data/engine/cinematic-asset-library.json` with reusable asset families (architecture, furniture, technology, props, environment dressing) and semantic affordance groups (sit, stand_at, inspect, approach). This is a planning/catalog layer, not a claim that each entry is a separately modeled GLB/FBX asset or that a complete physics interaction system exists.

### 5. Quality check
Added `tools/qc/world-expansion-static-selftest.mjs` and `npm run qc:world-expansion`.

Executed result:
`PASS: 28 registered environments; 3 new templates; 3 director routes.`

JSON parsing and cross-reference validation were also executed successfully.

## Not yet verified
The package's dependencies are not installed in this workspace. The existing cinematic self-test fails to start because the `typescript` package is unavailable (`ERR_MODULE_NOT_FOUND`). Therefore the following have NOT been verified in this run:
- TypeScript compilation/typecheck.
- Remotion/Three.js rendering of the new environments.
- Visual review of newly rendered stills.
- Character collision, camera clearance, seated IK and navigation in the new layouts.
- Full project regression suite or final episode render.

Do not treat this build as production-certified until dependencies are installed and these tests are run.

## Versioning
Package version updated to `9.0.0`; engine remains episode-independent. No competitor video, audio, character, or copyrighted asset was copied into the engine.
