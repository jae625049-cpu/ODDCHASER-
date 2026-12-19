# ODDCHASER Cinematic Master Upgrade — Implementation Contract

Status: engineering contract / acceptance criteria. This file does not claim that every subsystem below is already implemented.

## Non-negotiable invariants
- Character identity lock: preserve the existing character model, proportions, silhouette, face construction, palette and rig. Animation may improve; character design must not change.
- 60 FPS lock: all Remotion compositions, episode timing, render shards, muxed output and final QC must remain exactly 60 fps. A mismatch is a release-blocking error.
- Existing working production path and source assets must remain reproducible. Changes are additive and must be validated before merge.

## Master production architecture

### 1. Narrative continuity director
Maintain an episode-level scene graph with stable location IDs, room IDs, time-of-day, cast presence, props and narrative beat IDs. Distinguish:
- same location + new camera coverage (wide / medium / close / insert / reverse);
- same building + different room;
- genuinely new location;
- intentional montage / flashback / time jump.

A new sentence or keyword is not sufficient evidence to change location. Use explicit narrative evidence, confidence thresholds, hysteresis and a transition budget. When evidence is weak, inherit the current location and vary coverage. Emit a transition reason and confidence for every location change. Preserve spatial screen direction, actor marks, prop state and lighting continuity across coverage shots.

### 2. Actor-aware graphics director
Every graphic must declare its semantic owner and lifetime. Support:
- actor-anchored stat / net-worth / name / comparison callouts;
- screen-space editorial graphics;
- diegetic environmental displays;
- chart / timeline / ticker graphics.

Actor anchors must be projected every frame from the rendered actor state, offset above the head, smoothed, kept inside safe margins, collision-tested against face/body/other overlays, and hidden or reflowed when the owner is off-screen or occluded. Never silently drop a required graphic. Report missing owner IDs, unresolved anchors, clipping and collisions as QC failures.

### 3. Cinematic story and coverage director
Interpret complete beats and their context rather than selecting a new set from isolated keywords. Plan establishing shots, coverage, inserts, reactions, action, transitions and visual metaphors with deterministic fallbacks. Every shot must have a narrative purpose, location identity, subject(s), camera intent and visual evidence.

### 4. World, lighting and materials
Expand reusable, registry-backed environments and props. Maintain a consistent world coordinate system and room layout across shots. Use layered key/fill/rim lighting, contact shadows, ambient occlusion, volumetric atmosphere where performant, material variation and coherent color grading. Environment variety must not override location continuity.

### 5. Camera and animation
Use shot-aware camera coverage and smooth moves; prevent wall/prop penetration, subject clipping, sudden scale jumps and unintended screen-direction reversals. Improve secondary motion, head/hand performance, foot planting, IK and object interaction without changing character identity.

### 6. Sound and editorial
Align cuts, transitions, music, ambience and SFX to narration beats and word timing. Preserve voice intelligibility and exact final duration. Use transitions only when motivated by the story.

### 7. Visual QC and repair loop
Run static checks, render smoke tests, full-frame decode/signal checks, sampled frame/contact-sheet review and final media metadata checks. Detect black/frozen frames, duplicate coverage, abrupt location jumps, missing overlays, wrong actor ownership, off-screen graphics, clipping, collisions, camera intersections, audio gaps/clipping and frame-rate drift. Repair only the affected shot, then re-render and re-verify. Never auto-approve a release when a required check is missing or inconclusive.

## Release gates (all required)
1. Character-lock regression: compare canonical character model/rig fingerprints before and after; any unapproved change blocks release.
2. FPS: episode metadata, Remotion composition, each shard, assembled MP4 and final probe all report exactly 60 fps.
3. Continuity: every scene transition has an explicit reason; same-location coverage retains the same location/room identity; no unexplained set changes.
4. Graphics: every required data callout renders, is attached to the intended actor or environment, stays in frame, avoids faces and collisions, and respects its time window.
5. Story: every beat has visual coverage and no unexplained empty/repeated shots.
6. Render: all shards present, contiguous, decodable, same engine fingerprint, no missing/duplicate frames.
7. Audio: voiceover and SRT coverage validated; final mix passes loudness, clipping, channel and duration checks.
8. Final review: contact sheets and sampled/full-frame QC reviewed; unresolved warnings are explicitly dispositioned.

## Channel-completeness checklist
ODDCHASER is the production engine, not the entire channel operation. A complete channel workflow also needs repeatable episode research/fact-checking, script structure, source/citation ledger, narration, subtitles, thumbnail/title/description, chaptering, upload metadata, accessibility, rights review, analytics feedback and a versioned style guide. These should be connected as stages with explicit inputs/outputs and approval gates.

## Implementation policy
- Implement in small, reviewable changes on a feature branch; never overwrite the production branch blindly.
- Before changing a renderer or schema, inspect its actual callers and fixtures.
- Add a deterministic regression test for every behavior change.
- Do not claim "zero errors" or "perfect" from a passing unit test. Release readiness requires actual rendered media and human visual review.
- Keep existing characters and 60 FPS unchanged.
