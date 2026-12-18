# ODDCHASER EP001 — Max reliability / cinematic pipeline upgrade

## What this upgrade changes

### 1. More controlled character direction
- Automatic acting remains deterministic and local. It does not invoke a hosted LLM or consume API credits during rendering.
- Explicit `poses` and `faces` authored in `episode.json` are preserved exactly; the director only fills channels that have no authored keys.
- Held props, contacts, furniture support, movement paths and face-only directives lock the body channel so an automatic gesture cannot override a scripted action.
- Short shots receive one deliberate auto-acting beat; longer shots may receive two. Cues are constrained to the shot duration.
- Adjacent same-mood shots cycle their opening acting beat using a stable actor/role/mood seed and shot ordinal, reducing repeated gestures without introducing randomness.

### 2. Camera and visual safety checks
- The local camera director searches candidate placements against the registered room bounds and camera-blocker/furniture volumes.
- It tests both lens position and sight-line intersections, then scores the framing of target heads/feet.
- The browser scene audit evaluates the same `evalShot` path used by Remotion at every timeline frame and reports camera blockers, head/feet framing, movement off-screen, jumps/snaps, collisions and grounding issues.
- The post-render QC decodes every MP4 frame and applies black-frame, freeze and scene-change signal checks at reduced resolution. It is a signal/integrity detector, not a semantic vision model.

### 3. Audio QC
- The existing production mixer uses voice-led side-chain ducking for music, ambience and SFX.
- Audio validation checks exact duration/sample count, 48 kHz stereo, clipping, voice-vs-background median and p90 level, integrated loudness and true peak.
- Final MP4 QC measures the AAC audio again after muxing.

### 4. Resumable cloud rendering (new in this revision)
- Added per-shard JSON manifests containing the exact frame interval, frame count, 1920x1080/60 FPS/H.264 profile, engine/episode/timing fingerprints and SHA-256 of the shard MP4.
- Added deterministic engine fingerprinting over render-affecting code, tools, static files, assets, package manifests, episode JSON and timing JSON.
- Added a shard-pool merger that only accepts artifacts whose metadata and MP4 hash match the current source version.
- Successful shards are preserved in a dedicated `oddchaser-<slug>-shard-pool` artifact for 7 days, even when a later shard fails and the final assembly cannot finish.
- The workflow now accepts `shards`, `reuse_run_id` and `assemble_only` inputs. A retry can render only failed indexes and reuse verified successful shards. If all shards succeeded but assembly/QC failed, assembly can be rerun without the 12 render workers.
- The validated timing JSON is now passed from preflight to audio/render/assemble jobs as an artifact, preventing different jobs from using different timing files.
- Old shards without a manifest or shards from a different engine/timing are deliberately rejected rather than silently mixed into a new render.

## Verification performed in this environment

- Dependency manifest/lock consistency: PASS.
- Furniture layout: PASS — 79 support anchors; zero unanchored seated poses; zero blocked exits; zero registered actor/furniture root overlaps; zero missing stand-up transitions; 5 mesh/metadata height checks.
- Smart Layout: PASS — 13/13.
- Scene Repair Regression: PASS.
- Shard manifest self-test: PASS — contiguous 12-shard coverage; engine fingerprint, frame-range and output-hash mismatches are rejected.
- Shard-pool self-test: PASS — current shards override reused shards; stale-engine artifacts are rejected; missing indexes are reported.
- Synthetic FFmpeg assembly integration: PASS — three 4-frame shards concatenate and mux to a 12-frame 1080p60 MP4 with AAC 48 kHz stereo; stale fingerprints are rejected.
- Shard-selection validation: PASS for full render, partial retry and assemble-only cases.
- Master static QC: TECHNICAL PASS — 105 shots, 0 static errors, 0 warnings. This report does not approve a rendered video.
- Cinematic metadata analysis: PASS — 105 3D shots, 0 metadata errors, 0 editorial review notes.
- Pipeline invariants: PASS — 1920x1080, 60 FPS, 23,816 frames, 12 contiguous shard ranges.
- Episode validation: PASS — 105 shots, 396.931 s, voiceover 396.930563 s, 209 SRT cues, 100% transcript-token coverage.
- JavaScript/MJS/CJS syntax checks: PASS.
- TypeScript/TSX syntax transpilation: PASS — 69 source/config files, 0 syntax diagnostics. This is syntax-only, not semantic typechecking.
- Python AST and JSON parsing: PASS — 11 Python files and 28 JSON files.
- Both GitHub Actions workflow YAML files parse and contain preflight/audio/render/assemble jobs.

## Checks not completed here

- `npm ci` did not finish before the local command timeout. `node_modules` was removed from the release package. Therefore dependency-backed semantic `npm run typecheck`, the complete Remotion self-test, `node tools/qa.cjs audit <slug>`, and Chromium smoke rendering were not run in this editing runtime.
- No new full 23,816-frame MP4 was rendered in this environment.
- No human visual/audio approval of a newly rendered MP4 has happened yet.
- The camera director and audits use registered geometry and deterministic measurements; they are not a general-purpose neural model that understands every arbitrary 3D mesh or judges dramatic quality like a human director.

## Release status

This is a stronger production candidate with deterministic acting safeguards, camera/furniture validation, audio validation, full-timeline pre-render scene audit, full-frame media signal QC, and a safe shard-resume protocol. It is **not certified as 100% error-free** until GitHub Actions completes dependency-backed checks, the full browser audit and a new render, and the resulting MP4 passes QC plus human review.


## Reliability hardening added in this package update

- `tools/qc/asset-integrity.mjs` adds a 16-check source gate for episode identity, unique shot IDs, 60 FPS timing, shot continuity, episode/timing count agreement, safe narration paths, ordered/non-empty SRT cues, and MP3 container signature.
- `tools/qc/package-review-candidate.mjs` packages the MP4 and all source/QC/contact-sheet evidence in a stable folder.
- `tools/qc/approve-release.mjs` promotes only after exact human confirmation and zero Master QC errors/warnings, verified render metadata, passing full-frame QC, and complete contact sheets; it records the MP4 SHA-256.
- Added `quality-gates.yml`, `approve-episode.yml`, and weekly Dependabot configuration.
- Both render workflow variants now publish a `REVIEW-CANDIDATE`; they no longer imply that automated technical QC alone is a publication approval.
- This update introduces no paid AI API. The current CPU-only GitHub-hosted runner is not treated as a local large-model inference host.
