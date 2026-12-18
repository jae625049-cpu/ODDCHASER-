# ODDCHASER Universal Engine V4 — Complete Audit
Evidence basis: source inspection, executed tests, real CPU renders of all 55 sets and sampled Episode 001 frames, and frame/cut analysis of the reference video. Claims not backed by an executed test are marked **UNVERIFIED**.

## 1. Verdict
V4 is a competent procedural-3D pipeline whose **documentation overstated its verification**. As shipped: `npm test` failed, Episode 001 could not even start rendering, and the V4 "verification" file reports results that cannot have been produced (dependencies were never installed in that session). After the fixes in the changelog the unit/registry layer is green, but **no complete episode has been rendered by anyone in this audit, the browser scene audit still blocks Episode 001, and visual quality is not competitive with the reference.** Final production approval is not possible.

## 2. Architecture (verified)
Remotion 4 + three.js/R3F; procedural sets in `src/sets/`; deterministic per-frame `evalShot` (scene.ts) → camera solver (camsolve.ts) → collision/safe-frame director (director.ts); rig/poses/faces in `src/engine`; QC in `tools/qa.cjs` (browser audit), `master-qc.cjs` (metadata), cloud sharding in `tools/cloud/`. 12-shard workflow exists. Real 1080p60 H.264 rendering works on CPU (measured ≈0.35 s/frame at concurrency 2 incl. start-up amortised).

## 3. Defects found
| # | Finding | Evidence | Status |
|---|---|---|---|
| 1 | Validator/resolver mark-offset mismatch made Episode 001 un-renderable | 27 problems thrown by `calculateMetadata` | **fixed** |
| 2 | Camera director put lens ~0.3 m from the head on 22/105 shots (sampled frames show a head filling the frame, viewed from above) | harness metric 62→0 events | **fixed** |
| 3 | Safe-frame overrides authored cameras | failing self-test | **fixed** |
| 4 | Stale overlap self-test | failing self-test | **fixed** |
| 5 | 12 of 55 registered sets had no director rule (apartmentNight, penthouse, showroom, hospitalExterior, cafeteria, city, apartments, rooftop, void, laboratory, subwayStation, spaceship) — unreachable by auto-direction | rules vs registry diff | **fixed** (rules added) |
| 6 | Auto-director: 137/137 shots single-actor, 0 props, 0 overlays, 0 SFX, 15 set flips | run on Episode 001 SRT | **fixed** in v2 (see §6) |
| 7 | `master-qc` reports "0 errors 0 warnings" for a plan the browser audit blocks with 40 critical warnings | both run on same plan | **open** — master-qc is metadata-only; do not read it as visual QC |
| 8 | Seated hero soles 2.7–3.0 cm under floor (4 shots), label-over-face (1) | audit output | **open** — a lift fix conflicts with the hip-height contract tested by 3 self-tests; needs rig/seat-height recalibration with visual check |
| 9 | Camera "snap" (17–38 % jump in one frame): the director re-runs a discrete candidate search every frame; when the winning candidate or the on/off decision flips, the lens pops. ~25 on Episode 001 | audit `[snap]` | **mostly fixed** (25 → 9; time-sampled interpolation in `scene.ts`); remaining are mainly hero pose snaps |
| 10 | "Word cues" are linear interpolation inside each SRT cue, not forced alignment; sync accuracy = SRT accuracy | `timing-from-srt.mjs` | **open** (limitation) |
| 11 | No check that SRT matches the actual MP3 audio (only final-cue vs duration ±2 s) | code | **open** |

## 4. Environments (Part 2) — what the renders show
Every set rendered at a generic camera. Honest tiers:
- **Hand-built, readable** (classroom, cafeteria, bedroom, city/street kit, Episode 001 locations): recognisable rooms with furniture, window light, depth.
- **V4 "world pack" additions** (24 sets in `worldPacks.tsx`, ~290 lines total ≈ 12 lines per set; e.g. bank, courtroom, factory, fire station, historical interior, ancient city, concert arena): a few boxes on a ground plane with a palette. A fire truck is a red box. **These are placeholders in everything but name**, despite passing the catalogue test (which checks IDs, not content). Not production-ready.
- Missing entirely: skyscraper interiors/exteriors with facade detail, airports beyond a terminal shell, bunker/shelter interiors (the reference's main setting), realistic materials (no PBR textures, no baked AO), reflections.
Per-set work needed: authored geometry density (props/furniture 40–150 meshes), baked/vertex AO, 2–3 camera views, safe bounds, regression still per set.

## 5. Characters/animation (Part 3)
Strengths: consistent hero silhouette, 40+ poses, 29 faces, seat/bed support system, staging separation. Limits (code + frames): poses are keyed targets blended by easing — no IK, no foot-planting, no procedural hand-to-prop reach; lip-sync is mouth flapping over intervals, not phonemes; supporting cast are colour variants of one rig; interaction (hug/hand-off) only via `contact` flag; `acting:auto` is rule-based. Idle noise exists but is low-amplitude → stiff. Collision prevention is static separation only.

## 6. Director (Part 5)
V4's `auto-director` was a first-match keyword switch. It does **not** understand narrative. V2 (this delivery) adds scene segmentation by dynamic programming, entity/role tracking, mood curve, coverage grammar, overlays/SFX/props, and writes evidence per shot. It **still does not understand narrative**: no negation ("No mansion" → penthouse was observed), irony, metaphor, pronoun resolution, or implied place. Output on Episode 001's SRT: 22 scenes, 8+ environments, multi-actor shots, 13 stat/label overlays, 26 SFX cues — but its camera plans produce 40 critical audit warnings (feet out of frame, camera outside room) on tight sets: the planner does not yet consult room bounds. **Human review required.**

## 7. QC (Part 6) — what really exists
Real and useful: browser pre-flight audit per frame (camera bounds, framing, floor contact, jump cuts, overlaps, furniture, snaps, overlay layout); registry validation; asset integrity; timing coverage ≥96 %; frame-decode and signal checks in the workflow. **Not implemented** (do not claim): broken-geometry or deformation detection, empty-environment detection, repeated-shot perceptual detection, frozen-animation detection from pixels, audio-vs-SRT cross-check, composition scoring. DETECT→REPAIR→RE-TEST currently exists only as safe metadata repair (`repair-episode`) plus the new jump-cut repair; re-render loops are not automated.

## 8. Full-episode production (Part 7)
Output spec of the workflow (1920x1080, 60 fps, H.264, AAC) is configured; **UNVERIFIED** end-to-end here. Blockers: Episode 001 audit errors (§3 #8), unverified shard/mux on real runners, 48 kHz stereo not independently confirmed, no human review.
