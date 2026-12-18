# ODDCHASER V11.1 — AI review, quality gate and targeted repair loop

## Implemented in this revision

- Offline master-video inspector counts frames, runs a complete decoder pass, collects up to 36 evenly distributed visual review stills at 960 px, identifies black intervals, detects longer silent regions and records codecs, dimensions, pixel format, frame rate, sample rate and channel count.
- Hardened production gate validates report structure and blocks critical technical errors, black intervals and non-master output specs (under 1920x1080 or not 60 FPS). Even a clean report remains `REQUIRES_HUMAN_REVIEW`; it is never auto-approved.
- Claude review remains optional and explicit. It receives up to 8 sampled stills plus metadata only. No full MP4/audio upload is performed by this adapter.
- Added AI issue-to-shot mapper that correlates review timestamps to the episode timing map and outputs shot number, ID, environment, frame-aligned boundaries and repair commands.
- Added targeted single-shot Remotion rerender. It produces a shot preview clip only and does not overwrite the master.
- Added exact-frame master replacement tool. It checks 60 FPS, matching image dimensions, exact replacement clip frame count, and source range boundaries; it preserves the original master audio, validates final frame count/duration and refuses to overwrite input/output files.
- Updated the universal environment catalogue and its registry QC: the 28 data-driven cinematic environment IDs are now included alongside existing packs, bringing the catalogue/runtime registry to 83 matching environment IDs.
- Updated version and lock metadata to 11.1.0 and refreshed the AI production guide.

## Tests completed

- AI pipeline regression: PASS — syntax checks, human-review gate, critical-error blocking, low-resolution blocking, synthetic 180-frame replacement, exact output frame count and preserved audio stream.
- Dependency manifest/lock check: PASS — declared runtime/development versions match lock metadata.
- Synthetic MP4 inspection: PASS — 180 frames counted, full decoder scan clean, 8 sampled frames generated, H.264 + AAC detected. The synthetic test is 1280x720 and is correctly flagged below the 1920x1080 master target.
- Production gate on synthetic review: `REQUIRES_HUMAN_REVIEW` as designed; it does not auto-approve.
- Targeted repair timestamp mapper: PASS — test issue at 2.5 s mapped to shot 2 and frames 120–240.
- Targeted rerender dry-run: PASS — correct 60 FPS frame boundaries and output command generated.
- Procedural asset QC: PASS.
- World expansion static QC: PASS.
- Smart layout: PASS 13/13.
- Seated IK static QC: PASS 10/10.
- Camera plan QC: PASS.
- Crowd layout QC: PASS.
- Universal library QC: PASS 23/23; 83 environment IDs match runtime/catalogue.
- World pack QC: PASS 15/15.
- Cinematic environment layout/navigation QC: PASS — all 28 procedural cinematic environments passed primitive/material validity, deterministic generation, mark clearance, seat-exit clearance, reachability and default-camera collision checks. Fixed 14 previously exposed mark-clearance/navigation findings across Bunker, Family Home and Celebration Hall.
- Asset catalogue QC: PASS 7/7 — 83 environment IDs match universal catalogue, runtime, asset catalogue and presets.
- Episode repair regression: PASS.
- Room-aware director QC: PASS.
- Cinematic world QC: PASS.

## Not completed in this environment

- `npm ci --ignore-scripts --no-audit --no-fund` exceeded the 120-second execution limit; the incomplete `node_modules` directory was removed. The package registry was not reachable reliably in this runtime.
- Therefore semantic TypeScript typecheck, Remotion-dependent suites, Chromium/browser scene audit, and a full actual episode render were not run here.
- No actual episode folder/master MP4 was provided as a production target in this request. The shot repair workflow was validated using generated synthetic H.264/AAC media, not a real episode.
- Claude API call was not made because it requires the user's API key and may incur API charges.

## Release status

V11.1 is a source-level engineering release candidate with an exercised synthetic shot-repair workflow. It is not a verified production master and cannot be labelled 100% error-free. Complete dependency-backed typecheck, Remotion tests, browser audit, a real episode render, full output inspection and human picture/sound review remain mandatory before publishing.
