# Final engineering roadmap
Legend: A verified · B implemented, not adequately tested · C partial · D missing · E not feasible at zero cost.

## Status
- **A**: typecheck; 39 engine self-tests (Node); registry validation; story-director self-test; 55 sets render; 1080p60 H.264 CPU render of 60 frames; asset integrity; camera-collapse fix (metric + frames).
- **B**: 12-shard workflow, audio mix/SFX, mux + MP3 verification, approval workflow, crowd system on real hardware, shard resume.
- **C**: director v2 (room-awareness), set quality (hand-built only), QC (geometric only).
- **D**: items in MISSING_FEATURES.
- **E**: true narrative comprehension; photoreal GI/reflections on CPU runners within time limits.

## Prioritised work (location → acceptance)
| P | Item | Where | Acceptance |
|---|---|---|---|
| 1 | Remaining `[snap]` (hero pose snaps) | `src/engine/actor.ts` pose track blending | Episode 001 audit: 0 `[snap]` (camera part done: 25→9) |
| 1 | Director v2 room/feet-aware framing | `story-director-core.mjs` (use `registry.sets[*].room`; widen fov / pick `full`→`medium` when camera would leave room) | auto plan audit: 0 critical warnings on ≥10 sets |
| 1 | Fix seated sole penetration (rig sit pose) | `src/engine/rig.ts` sit/sitThink/sitSlump leg angles | 0 `furniture-grounding` errors |
| 1 | Run one full episode on GitHub Actions and review | workflow | MP4 1080p60, AAC 48 kHz stereo, duration = MP3 |
| 2 | Audio↔SRT check via `ffmpeg silencedetect` | new `tools/qc/audio-srt-sync.mjs` | flags cues <35 % voiced |
| 2 | Upgrade 24 world-pack sets | `src/sets/worldPacks.tsx` → per-set modules | each ≥40 meshes, 2 views, still-test |
| 2 | Pixel QC: black/frozen/duplicate frames, empty scenes | `tools/qc/` (ffmpeg + PNG stats) | synthetic bad clips detected |
| 3 | Secondary motion + foot IK | `src/engine/actor.ts` | no foot slide in walk test |
| 3 | Forced alignment from audio energy | `timing-from-srt.mjs` | word cue error < 120 ms on a labelled sample |
| 3 | Baked AO / contrast grade | sets + ffmpeg grade | A/B stills |
Resource note: all items are CPU-only; steps 1–2 add seconds of Node/ffmpeg time, set upgrades increase per-frame cost (re-measure with the 60-frame benchmark).
