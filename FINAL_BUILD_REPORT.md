# Latest build status — superseding update

The latest authoritative changes and verification status are in `ODDCHASER_MAX_UPGRADE_REPORT.md`, `ODDCHASER_MAX_UPGRADE_VERIFICATION.txt`, and `GITHUB_RESUME_RUNBOOK.md`. Use those files for the current release candidate; sections below document earlier upgrade work.

---

# ODDCHASER Episode 001 — seating, motion and scene-safety upgrade

## What was changed in the engine

### Character motion
- Idle motion is now a small deterministic breathing/head-settle layer. It does not invent arm swings.
- Speech/talk motion no longer invents hand gestures; the authored arm pose remains in place and mouth movement remains separately driven by talk cues.
- Supported actors are locked to their furniture anchor and cannot run a locomotion path while the support is active.
- Keyed emotional/expressive poses can change the upper body while the pelvis and legs remain in the authored seated pose.

### Seats, sofas, beds and standing exits
- Rebuilt the apartment sofa as a low seat with separate cushion, back and arm geometry. Its top surface is 0.58 m and the episode anchor uses the same height.
- Rebuilt the penthouse sectional sofa at the same human sitting height (0.58 m) with a separate low cushion/back/arms.
- Rebuilt private-jet seats with a lower seat pan (0.62 m) and separated pedestal, cushion, back, headrest and armrests.
- Aligned restaurant chair geometry and registry surface height at 0.50 m.
- Kept hospital mattress surface and patient support height aligned at 0.52 m.
- Added explicit furniture kind, seat height and side/aisle exit metadata to every supported actor in Episode 001.
- Added explicit stand-up transitions before the four seated-to-standing scene changes (shots 9, 26, 52 and 97). Each transition eases the character out of the seat and toward clear space before the cut. Restaurant exits go to the side aisle rather than through the dining table.

### Visual layout
- Fixed a specific CSS shrink-to-fit issue in financial StatCallout overlays. Right-aligned figures now reserve a fixed horizontal width instead of wrapping digits/labels vertically at the right edge.
- Right-aligned callouts scale from their right edge to keep the anchor stable.

### Quality gates
- Added a furniture-layout test covering all 79 support anchors, seated poses without support, stand-up exits, actor/furniture anchor collisions, stand-up transitions, and agreement between rendered mesh tops and seat metadata for sofa/chair/aircraft seat/mattress.
- Extended scene audit to check supported actor placement, seat height, movement while supported, furniture collisions, floor penetration and excessive foot-floating.
- Added deterministic stand-up transition coverage to the Remotion engine self-tests.
- Kept the existing Smart Layout, Master QC, cinematic analysis, dependency verification, 60 FPS pipeline validation and narration/subtitle validation.
- Fixed the root GitHub workflow so the furniture QC command runs from the extracted engine directory.

## Checks completed locally

- Furniture-layout self-test: PASS — 79 support anchors; 0 unanchored seated poses; 0 blocked exits; 0 actor/furniture anchor collisions; 0 missing stand-up transitions; 5 mesh/metadata height checks.
- Smart Layout self-test: PASS — 11/11.
- Dependency manifest/lock consistency: PASS.
- Master static QC: TECHNICAL PASS — 105 shots, 0 errors, 0 warnings. This is static project data only.
- Cinematic metadata analysis: PASS — 105 3D shots, 0 metadata errors, 0 review notes.
- Pipeline invariant test: PASS — 1920x1080, 60 FPS, 23,816 frames, 12 contiguous shards.
- Episode validation: PASS — 105 shots, 396.931 seconds, 209 SRT cues, 100% narration-token coverage; audio duration 396.930563 seconds.
- Both workflow YAML files parse successfully.
- JavaScript/MJS/CJS syntax checks, TypeScript/TSX syntax transpilation, Python AST parsing and JSON parsing pass.

## Not verified in this environment

- Full semantic TypeScript typecheck could not complete because this editing environment has no installed `node_modules`; React, Remotion, Three and their type declarations are therefore unresolved. This is an environment/dependency-install limitation, not a proven clean typecheck.
- Full Remotion engine self-tests and browser-backed scene audit were not run here because Remotion/Three packages are not installed in this runtime.
- A real Chromium smoke render was not run.
- The modified episode was not rendered as a new full 23,816-frame MP4 in this environment.
- Final visual and audio review of a newly rendered version has not happened.

## Release status

This is a materially revised production candidate with targeted fixes for the visible furniture/seat occlusion, unsteady idle gestures and vertical financial overlay problems found in the supplied video. It is **not honestly certifiable as 100% error-free yet** because a real browser render and full final-video inspection are still required. Run the GitHub Actions preflight and render, inspect the updated MP4 and QC evidence, and only then approve publication.


## Additional scene audit and overlay fixes (latest consolidation)

- Corrected the generic foot-ground check to use `ActorState.groundY` (the true ground before the visual sole correction), not `ActorState.pos.y` (already lifted). Actively seated actors are excluded from this floor-root check and remain covered by separate furniture/mattress grounding tests. This targets the false 3 cm seated-foot and ~7 cm walking-foot audit warnings reported by Claude.
- Preserved the `groundY` baseline when blending actor states between shots, avoiding a second application of the sole lift.
- Changed four near-identical shots (2, 7, 15, 34) from forced `cut` to continuous `flow`, matching the same-set shot continuity rule.
- Reframed paired restaurant shots 40 and 96 to medium / chest focus / 55° FOV while retaining both hero and owner targets, addressing top-of-head clipping without hiding a subject.
- Expanded Smart Layout from corner-only placement to a deterministic three-column, multi-row search with six scale steps, and wired the selected size/width through Stat, Title, Label, Stopwatch, NewsBar, Counter, HUD list and Caption renderers. This makes the visual renderer obey the selected rectangle rather than solving one box and drawing another.
- Updated news headline/ticker type sizing to the selected lower-third width and reduced StatCallout's minimum font floor so long values can genuinely shrink into narrow placements.
- Added a new camera/grounding/overlay regression test, now run in both GitHub Actions workflows.


## Consolidated final verification pass (December 13, 2026)

- Furniture layout self-test: PASS — 79 support anchors; 0 unanchored seated poses; 0 blocked exits; 0 actor/furniture anchor collisions; 0 actor/actor root overlaps; 0 missing stand-up transitions; 5 mesh/metadata height checks.
- Smart Layout self-test: PASS — 13/13.
- Scene repair regression: PASS — 4 flow edits; 2 protected two-shots; grounding regression; overlay renderer sizing; authored-only arm movement.
- Dependency manifest/lock consistency: PASS (manifest + lock only; installed packages not verified locally).
- Master static QC: TECHNICAL PASS — 105 shots, 0 static errors, 0 static warnings. The tool explicitly reports `release NOT APPROVED` because no new render/human review was supplied.
- Cinematic metadata analysis: PASS — 105 3D shots, 0 metadata errors, 0 editorial review notes.
- Pipeline invariant test: PASS — 1920x1080, 60 FPS, 23,816 frames, 12 contiguous shards.
- Episode validator: PASS — 105 shots, 396.931 seconds, 209 subtitle cues, 100% narration token coverage; audio 396.930563 seconds.
- JavaScript/MJS/CJS syntax: PASS.
- TypeScript/TSX transpilation: 68 files, zero syntax diagnostics. This checks syntax only, not semantic typing.
- Python AST: 10 files; JSON parse: 28 files; both workflow YAML files parse and contain preflight/audio/render/assemble jobs.

### Still required on GitHub Actions

A dependency-backed `npm ci`, semantic `npm run typecheck`, `npm test`, Remotion QA (`qa.cjs selftest` and `qa.cjs audit`), Remotion-managed Chromium installation, browser-backed full scene audit, Chromium smoke render, 12-shard render, assembly and final MP4 QC were not completed in this editing environment. The local package edit environment lacked `node_modules` and could not retrieve the dependency registry. These are intentionally retained as mandatory preflight/render steps in the supplied GitHub workflows. No new MP4 has been rendered from this revision, and no claim is made that visual/audio approval is complete.

### Interpretation of the previous Claude audit

The latest uploaded Claude error report describes 16 actor-overlap findings, 4 jump-cut findings, seated/walking grounding findings, 2 head crops and other camera/overlay warnings. This revision directly addressed the four forced cuts, the two identified restaurant head crops, the grounding-baseline bug, the furniture support system and overlay candidate/render-size mismatch. The static furniture check currently finds zero authored actor-root overlaps in the current uploaded episode data. However, the 16 dynamic overlap findings and the remaining 7 camera-room / 10 overlay-layer warnings cannot be declared resolved until the full browser-backed scene audit runs against this exact revision. Do not suppress those findings or waive them without examining their frame/time and actors.


## Cinematic director, camera collision and audio pass (December 13, 2026)

### Director / performance changes
- Added a deterministic, local cinematic director (`src/episode/director.ts`). It classifies the narration's broad emotional context and picks authored pose/face beats by character role. It makes no hosted LLM or vision-model calls and consumes no Claude/API credits at render time.
- Performance plans now remove duplicate gestures within each role's sequence and choose shot-specific deterministic beats. Character body blocking is protected when a character is on a movement path, holds a prop, is in a contact interaction, is seated on furniture or is marked face-only. Automatic direction changes facial cues without replacing those authored mechanics.
- Shot actor cues, staging and performance are cached once per shot rather than being re-resolved at every frame. This removes repeated work from the 60 FPS evaluation loop.
- Existing hospital directives now distinguish hero, parent, patient-child, medical staff and hospital staff; mood selection prioritizes tender/hopeful narration before the hospital-urgent fallback so hopeful/tender beats do not default to panic expressions.

### Camera director
- Camera placement now checks both lens-volume collision and the camera-to-subject sight line against registered furniture/set blockers on the final camera for each rendered frame (after authored move, shake and flow).
- The search is deterministic and bounded to 90 coarse candidate views rather than the previous 450-candidate grid. Blocker geometry is cached per set.
- If no collision-free candidate exists, the scene audit receives an explicit unresolved-camera error instead of silently claiming the shot is safe. Subject framing penalties also mark a reframe unresolved if the target remains outside the image.
- Existing full-frame head/feet framing checks remain in the frame-by-frame scene audit.

### Soundtrack
- Voice is normalized before mixing. A fast-attack / slower-release narration envelope ducks music by 12 dB, ambience by 13 dB and SFX by 8 dB while speech is active.
- Music fractional levels are interpreted as linear gains (converted to dB) and receive an additional dialogue-safe trim. SFX fractional levels are also converted from linear gain to dB rather than being mistaken for dB values.
- The master is normalized around -16 LUFS with a -1.5 dBTP limiter target. `validate_mix.py` checks duration, 48 kHz stereo, clipping, dialogue/background percentiles, integrated LUFS and true peak; it now fails closed if FFmpeg cannot provide a loudness measurement.
- The audio job writes `mix-qc.json` as a separate artifact. The post-render MP4 QC re-measures final AAC integrated loudness and true peak after muxing.

### Post-render visual media QC
- Added `tools/qc/full-frame-visual-qc.py`. It uses FFprobe to validate H.264 1920x1080/60 and AAC stereo/48 kHz/duration, then decodes every final MP4 frame through black-frame, freeze and scene-change signal detectors at reduced resolution. Black intervals and frame-count mismatches block delivery; freeze/cut candidates are reported for review because some held shots/transitions may be intentional.
- The same report explicitly states that signal analysis cannot semantically judge acting, body intersections or art direction. The browser-backed `qa.cjs audit` still evaluates the exact Remotion scene model at every timeline frame, and contact sheets are generated for human visual review.
- The full-frame script passed a 180-frame / 3-second end-to-end smoke test in this environment. A scan of the previously supplied 396.9-second MP4 exceeded this environment's execution limit; the complete scan is therefore configured in the GitHub assembly job for the newly rendered MP4.

### New checks completed locally
- Audio mix generation/validation: PASS — 396.931 s, 48 kHz stereo, 0 clipped samples, -16.28 LUFS, -3.32 dBTP, voice/background median -21.23 dB and p90 -9.96 dB.
- 3-second final-MP4 signal-QC smoke: PASS — 180/180 frames decoded, no black intervals, no >2 s freeze events.
- Scene director, collision-aware staging, camera blockers, and deterministic role acting are wired into `evalShot`; semantic runtime tests remain in `npm test` and the GitHub browser audit.

### Release caveat
This revision materially improves the director, camera safety, motion repeatability, dialogue priority and post-render verification. It is still not a newly rendered or 100%-visually-approved MP4. This local environment does not have the installed Remotion/Three/React dependency tree or browser, so the full semantic typecheck, Remotion tests, 23,816-frame scene audit, Chromium render and new final export must execute on GitHub Actions. Human review of the new MP4/contact sheets is still required.

## Scope and honest release status — latest consolidation

### What is meant by “AI director” in this build
The new director is a **deterministic rule-based cinematic director**, not a neural model or cloud LLM. It reads shot narration text, scene type and authored character role, then chooses from the engine's existing authored poses/facial expressions; it also uses registered obstacle geometry to correct camera positions. This is intentional: no API key, no network inference, repeatable results, and no Claude/model credits during rendering. It does **not** understand the story like a human director, infer emotion from raw voice prosody, or use computer vision to recognize arbitrary unregistered objects.

### Frame-review coverage
- The browser-backed Remotion scene audit is configured in GitHub Actions to evaluate the exact scene model across the complete 23,816-frame timeline and check actor overlap, camera framing/collision, overlays and grounding.
- The final MP4 signal QC decodes all frames after assembly and checks decode count, black intervals, long freeze candidates and scene-change candidates at reduced resolution.
- A separate contact-sheet job produces two visual samples per second (about 794 samples for this episode) for human review, plus brightness metrics.
- A 180-frame / 3-second end-to-end media-QC smoke test passed locally. The full scan of the previously supplied 396.9-second MP4 exceeded the local execution limit. These automated checks are not semantic visual AI and do not replace a person watching the final video.

### Latest local audio rebuild
- The revised audio mixer rebuilt `mix.wav` at 396.931 seconds / 48 kHz stereo and reported the dialogue side-chain active for 92.9% of the timeline.
- A prior detailed mix-QC report in the workspace measured -16.28 LUFS, -3.32 dBTP, zero clipped samples, median background/voice -21.23 dB and p90 -9.96 dB. A second full-duration validation attempt during this consolidation exceeded the local execution limit; the updated GitHub audio job regenerates and revalidates the mix from scratch before rendering.

### Remaining blockers before release approval
- Local environment did not have the project's `node_modules`; therefore the semantic `npm run typecheck`, Remotion tests, browser-backed complete scene audit and Chromium smoke render must complete on GitHub Actions.
- No new full 23,816-frame MP4 was rendered from this exact source revision in the editing environment.
- The static data tests and local regression checks passing do not prove that every rendered pose/camera view is artistically correct. Review GitHub's full scene audit, full-frame report, contact sheets and final MP4 before release.

**Release state: production candidate only — not yet approved for publication.** No claim of “100% error-free” is made until the exact packaged revision passes GitHub preflight, full browser scene audit, all 12 render shards, final assembly/media QC, and human visual/audio review.
