# Missing / partial features (verified against code, not docs)
| Area | Status | Detail |
|---|---|---|
| 24 V4 world-pack sets | **Placeholder-grade** | ~12 lines each (boxes + palette); catalogue test checks IDs only |
| Skyscraper/airport/bunker/industrial depth | Missing | no detailed facades, no bunker/shelter set |
| Baked AO, reflections, PBR textures | Missing | not present in render path |
| IK / foot-planting / secondary motion | Missing | poses are blended keyframes |
| Phoneme lip-sync | Missing | mouth flap on intervals |
| Forced word alignment | Missing | linear interpolation inside SRT cues |
| Audio↔SRT cross-check | Missing | only last-cue vs MP3 duration (±2 s) |
| Perceptual QC (frozen frames, repeated shots, empty scene, deformation, composition score) | Missing | only geometric audit + signal checks |
| Automated re-render repair loop | Missing | repair is metadata-only |
| Continuous camera correction | **Defect** | `[snap]` warnings |
| Room-aware camera planning in director v2 | Partial | 40 critical warnings on auto plans |
| Negation/semantic understanding in director | Not feasible zero-cost | needs an LLM; lexicon limits documented |
| Full-episode render proof | Unverified | no run in this audit |
