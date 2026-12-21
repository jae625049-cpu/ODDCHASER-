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


## 2026-12-21 implementation follow-up
The current source tree has evolved beyond parts of the earlier audit. The following additions are now in the production code path:

| Area | Current status | Scope / limitation |
|---|---|---|
| Word-timed mouth articulation | **Implemented** | Deterministic viseme-like mouth aperture samples are generated from aligned word timestamps for the hero narrator and actors with explicit talk windows. SRT-derived word starts do not provide true phoneme boundaries, so this is not forced phoneme alignment. |
| Locomotion secondary motion | **Implemented** | Small deterministic head/torso counter-motion is layered over gait cycles. |
| Post-render visual signal QC | **Implemented** | FFmpeg checks video/audio streams, duration, long black intervals and long frozen intervals. Static title cards can trigger a freeze warning; this does not assess acting, composition or semantic correctness. |
| Black character identity | **Preserved and regression-tested** | Head/body/exposed limbs continue to use the near-black ink material; role-specific wardrobe remains a separate, distinct layer. |

Still open and not to be described as completed:
- Full two-foot contact IK for running/sprinting, sharp turns and direction changes; walking, sneak and jog now have deterministic sagittal-plane stance-foot solving, but still require motion playback acceptance testing.
- True audio phoneme forced alignment and robust audio↔subtitle speech-boundary verification.
- Automated perceptual review of character proportions, facial acting, staging, prop contact, camera composition and visual story continuity.
- A tested automated repair-and-rerender loop for image-level defects.
- Final whole-episode render proof and human playback approval for each episode.
