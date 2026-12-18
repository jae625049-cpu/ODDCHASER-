# Audit and engineering report — cinematic environments (on top of V7.0)

## Audit of the original V7.0
- Remotion 4 + Three.js. Sets are React components registered in src/sets (indoor.ts, outdoor.ts,
  worldPacks.tsx, extendedWorlds.tsx) with marks, seat volumes and camera blockers.
- Many environments already existed, built from toon-shaded flat-colour primitives.
- Gaps: no surface textures or reflective materials; environments defined only in source code; one mesh per
  primitive; many world packs have no seat volumes or camera blockers.
- Overlap: several themes exist in both worldPacks and extendedWorlds or older sets. Nothing was removed.
- Integration risk: QC parses the registry files as text, so the new sets are merged in src/sets/index.ts only.
- This audit focused on the environment/rendering path; it is not a line-by-line review of every tool.

## Changes
Added: src/sets/cine/{layout.ts,render.tsx,index.tsx}, data/engine/cinematic-environments.json,
tools/qc/cine-environments-selftest.mjs, tools/qc/cine-render-stills.mjs, docs/CINEMATIC_ENVIRONMENTS.md,
docs/cinematic-previews. Modified: src/sets/index.ts (2 lines), package.json (scripts only).
No dependency changes. Existing set IDs and APIs are unchanged.

## Test results (actually executed)
| test | result |
|---|---|
| typecheck | pass |
| qc:cine (22 environments) | pass |
| render still of every environment (SwiftShader, half resolution) | 22 rendered |
| temporary 3-shot episode through the Episode composition (standing, seated on sofa, forest) | validated and rendered (test files removed) |
| existing Node QC scripts | 10 pass, 2 fail |
| engine SelfTest composition in Chromium | 38/40 |

Failures (both also fail on the untouched original):
- story-director: "scene continuity (switches < 20% of shots)".
- engine self-tests: "expressive pose keys keep a supported actor seated" and "supported actor cannot drift or run a gait
  while a seat anchor is active". These concern seated characters and should be fixed before relying on seated shots.
Because of them `npm test` as a whole does not pass, before or after this change.

## Limits
- Stylised low-poly with PBR surfaces, not photorealistic. No ray tracing, true global illumination,
  screen-space AO or planar mirrors; AO is a contact-shadow approximation.
- Navigation is verified on a 2D grid between marks. The engine does not path-find at runtime; authored walks must
  go between clear points.
- The auto story director does not yet pick cine_ sets by itself (not added to environment-presets.json);
  use them explicitly in episode.json.
- Full-video render time, GPU/CI performance and every camera angle were not measured. Stills took about 11–22 s each
  on a CPU software renderer.
- Not yet covered as separate environments: university campus exterior, clinic/operating room, train platform outdoors.
