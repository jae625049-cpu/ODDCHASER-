# Seating and motion patch notes

- Lowered/rebuilt the apartment and penthouse sofas to human sitting height and matched the registered support surfaces.
- Rebuilt aircraft seats with a lower seat pan and distinct seat/back/arm components.
- Matched restaurant chair and hospital mattress geometry to their support heights.
- Anchored all 79 seated/lying actor instances to registered furniture, with explicit kind, surface height and stand-up exit.
- Added smooth stand-up exits for shots 9, 26, 52 and 97; the diner exits use the side aisle, not the table.
- Removed invented idle/talk arm movements; kept only subtle deterministic breathing/head motion.
- Locked supported poses and prohibited locomotion while seated.
- Fixed right-edge StatCallout width so values/labels cannot wrap vertically.
- Added static furniture/stand-up/mesh-height audits and Remotion self-tests.

- Integrated Claude's latest `groundY` fix so state blending does not double-count sole lift, and updated the blended-sole regression expectation.
- Fixed parsing of negative named offsets such as `bedB-0.95,0,0.0`.
- Corrected four forced jump cuts and two restaurant close-up camera crops from the latest QA findings.
- Expanded Smart Layout + scene regression coverage to 13/13 and added a separate scene repair regression check.


## Cinematic director / camera / audio upgrade
- Added deterministic narration-aware performance direction for hero, merchant, parent, patient-child, medical staff, hospital staff, customers and bystanders.
- Deduplicated repeated body gestures per role/mood and preserved authored body actions for paths, held props, contact and furniture-supported characters. Face cues can still be directed independently.
- Cached actor cue resolution, staging and performance plans once per shot to reduce 60 FPS render CPU work.
- Added camera lens and sight-line collision avoidance against registered furniture and set blockers, safe-frame scoring, bounded 90-candidate search and per-set blocker caching. The full scene audit fails when no valid camera placement is found.
- Rebalanced audio: narration loudness normalization, side-chain ducking for music/ambience/SFX, correct linear-gain-to-dB interpretation, -16 LUFS master and true-peak guard.
- Added persisted mix QC report and post-AAC audio loudness validation.
- Added a post-render full-frame MP4 signal pass (black frames, freezes, scene changes, frame count and A/V profile) and retained per-frame Remotion scene audit plus review contact sheets.

## Cinematic director, camera and sound pass
- Added deterministic narrative/role-aware acting direction. It varies authored pose and facial-expression beats by shot, deduplicates repeated gesture plans and preserves explicit body mechanics for props, movement paths, contact and furniture-supported poses.
- Added camera obstacle avoidance against registered furniture/set AABBs, lens-volume collision tests, camera-to-look sight-line checks and subject safe-frame scoring. Unresolved camera placements are surfaced to the scene audit.
- Added per-shot actor preparation caching to avoid repeated cue/staging/performance work on every 60 FPS frame.
- Added bounded collision-aware actor root staging for static blocking.
- Rebalanced soundtrack construction: voice normalization, side-chain ducking for music/ambience/SFX, linear gain conversion, -16 LUFS master target, true-peak guard and fail-closed dialogue/loudness QC.
- Added post-render signal QC that decodes every frame, checks black intervals, long freezes, scene-change candidates and audio/video profile; the workflow also generates a two-samples-per-second contact sheet for human review.
- The director is deterministic rule-based logic, not a hosted generative AI/vision model; it has no API usage or model-credit cost. Audio-emotion inference from prosody and visual recognition of arbitrary unregistered props are not implemented.
