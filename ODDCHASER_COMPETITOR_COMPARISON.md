# Competitor benchmark (reference video analysed only for technique; nothing copied)
Measured: 1203 s, 512x288, 30 fps, AAC mono 22 kHz (a compressed upload, so fine detail cannot be judged), 350 detected cuts → mean shot 3.4 s (median 3.1 s). Visual observations from sampled full-frame sheets and 4 full frames.

| Category | Reference (observed) | ODDCHASER now | Gap / technical reason | Concrete solution (zero-cost) |
|---|---|---|---|---|
| Environment | Densely dressed, enclosed, cohesive colour worlds; layered foreground/midground/background | Hand-built sets OK; 24 V4 sets are box scenes; rooms sparse | Mesh density and set-dressing density, no AO | Dressing library + per-set prop scatter rules, vertex AO bake, 2 landmark props per view |
| Characters | Large readable faces, many distinct character designs, crowds | One black hero + colour variants; flap-mouth | Expressive range per head, cast variety | More hair/hat/body-scale variants (data only), crowd already instanced (≤120) |
| Animation | Constant secondary motion | Keyed poses + low idle | No overlap/follow-through, no foot IK | Add spring-damped secondary motion on arms/head; two-bone IK foot-plant |
| Camera | Frequent cuts, varied sizes, shallow depth cues | Rich move vocabulary but per-frame director pops (snap) | Discontinuous camera correction | Continuous correction (audit §3 #9); room-aware planner |
| Lighting | Strong key/rim contrast and vignette | Flat-ish PCF shadows, fill/rim exist | No AO/GI, little contrast shaping | Baked AO + per-palette contrast LUT in ffmpeg grade pass |
| Materials | Simple but consistent stylised shading | Toon materials with outlines | Comparable style, less texture variety | Procedural canvas textures (no downloads) |
| VFX | Frequent overlays, particles, transitions | Particles/grades/overlays exist | Used sparingly by planner | v2 director now emits overlays/grade/particles by mood |
| Editing | ~17 cuts/min, constant visual change | Shot lengths set by narration (≈2.9 s mean on Episode 001 SRT with 137 beats/397 s ≈ 21 cuts/min) | Comparable cadence; quality of each shot differs | n/a |
| Storytelling | Visuals literally illustrate each line | Keyword mapping; negation-blind | No semantic grounding | Extend lexicon per genre; human review gate |
| Consistency | Consistent character/colour language | Hero consistent; sets uneven (tiers above) | Uneven set quality | Raise world-pack sets to the hand-built tier |
| Overall | Polished, dense, fast | Competitive only on the hand-built sets; not competitive overall | Content density, not renderer capability | See roadmap P1–P3 |
**Conclusion: not yet competitive.** The renderer is capable; the gap is scene density, animation richness and QC-clean cameras.
