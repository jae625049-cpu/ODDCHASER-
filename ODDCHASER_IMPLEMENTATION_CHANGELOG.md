# Implementation changelog (V4 → V4.1-audit)
Backup of the untouched upload: `ODDCHASER_V4_BACKUP_original.tgz` (delivered alongside).

## Confirmed defects fixed
1. **Episode 001 could not render.** `src/episode/validate.ts` parsed marks with `split('+')`, so `bedB-0.95,0,0.0` was an "unknown mark" (27 problems → `calculateMetadata` throws). New shared `splitPlace()` in `src/episode/resolve.ts` is used by `place()`, the look-target parser and the validator, so they can no longer diverge.
2. **Camera collapsed onto the hero's face** on 22/105 Episode 001 shots. `directCameraPlacement` treated the furniture the hero sits at/on as a sight-line blocker and moved the lens to ~0.3 m from the head. Now: blockers containing the subject don't occlude; lens may not be < max(min(1.1 m, 0.9·base), 0.7·base) from the subject on non-close shots; wider yaw/radius search. (`src/episode/director.ts`)
3. **Subject-safe-frame overrode explicitly authored cameras** (pos+look or keyframed path). Now skipped for those; collision blockers still apply. Fixes a failing self-test.
4. **Stale self-test** asserted overlap detection for static actors that V4's staging director already separates. Rewritten as two tests (auto-separation; colliding authored paths are flagged).

5. **Camera "snap" (round 2).** `src/episode/scene.ts`: the director's correction is now sampled on a fixed 0.1 s grid and smoothstep-interpolated (deterministic in t, safe for out-of-order frame rendering), with a residual safety pass. Episode 001 audit: `[snap]` 25 → 9 (remaining ones are mostly hero pose snaps), total warnings 39 → 25, overlay-layout/framing errors unchanged or fixed.

## Tried and reverted
- Seated-sole grounding (`actor.ts`, `rig.ts` sit-leg angles, audit tolerance): lifting seated actors 3–7 cm fixed some of the 4 `furniture-grounding` errors but broke 3 self-tests that pin hips to the seat surface (hips 0.614 vs 0.580). Reverted. The real fix is rig leg length vs. seat heights and needs visual verification.

## New reusable systems
- `tools/qc/node-harness.mjs` + `src/episode/registry-check.ts` — run any engine TS in plain Node (no Chromium).
- `tools/qc/episode-registry-validate.mjs` — fast gate; added to `npm test` and the workflow pre-flight.
- **Story Director v2**: `tools/production/lib/story-director-core.mjs`, `data/engine/story-lexicon.json`, `src/episode/director-registry.ts`; `auto-director.mjs` uses it by default (`--legacy` keeps V4 behaviour). Viterbi scene segmentation, character tracking (up to 2 supporting cast), mood curve → timed faces/poses on word cues, coverage grammar (no adjacent same size, xclose rate-limit), money/time stat overlays, scene labels, rule titles, SFX, held props, opt-in crowd, registry-checked IDs, per-shot evidence report.
- 13 new rules in `data/engine/director-rules.json` (12 registered sets previously had none).
- `tools/production/apply-audit-repairs.mjs` — removes forced `cut` where the audit reports a jump cut (applied to Episode 001: 8 shots; 13 → 5 errors).
- `ODDCHASER_CHROME` env var in qa/stills/render-shard/preflight (offline sandboxes).
- Tests: `story-director-selftest.mjs`, `qc:story`, `qc:registry` scripts.

## Changed data
`public/episodes/<slug>/episode.json`: `cut:"cut"` removed on shots 3,5,8,17,25,40,51,96 (audit-recommended; narration/timing untouched; `.bak` kept).

## Not changed (deliberately)
Renderer, hero identity, audio engine, workflows other than one added gate line, all 55 set modules.
