# ODDCHASER max upgrade — changelog

- Preserved authored actor body/face keyframes; auto director now fills only un-authored channels.
- Reduced repetitive acting by cycling deterministic role/mood beats and limiting auto gestures by shot duration.
- Added SHA-256 shard manifests and a render-input fingerprint.
- Added safe shard-pool merge/reuse across workflow runs, rejecting stale engine/timing/episode artifacts.
- Added workflow inputs for selected shard indexes, previous run ID and assembly-only retries.
- Added a pool artifact retained for 7 days, including after incomplete shard runs.
- Increased shard and audio mix artifact retention from 1 to 7 days.
- Propagated the exact timing file created by preflight to audio/render/assemble jobs.
- Added self-tests for shard manifests, pool merging, stale artifact rejection and missing-shard reporting.
- Added a synthetic FFmpeg assembly integration test for concatenation, 1080p60/AAC output and stale-manifest rejection.


## 2026-12-15 — Free reliability and release-gate hardening

- Added a Node-only source asset integrity gate for Episode JSON, timing continuity, MP3 signature, SRT cue integrity and narration path containment.
- Added a push/PR CI workflow for semantic TypeScript checks, existing engine regression suites, shard invariants, Python compile checks and high/critical production dependency advisory detection.
- Added weekly Dependabot updates for npm packages and GitHub Actions; updates are proposed as PRs and must pass CI.
- Added a sampled full-video exposure report alongside full-frame decode checks and dense post-render contact sheets.
- Changed the render output to an explicitly named `REVIEW-CANDIDATE` artifact.
- Added a separate human release-approval workflow that requires zero Master QC warnings/errors, verified render metadata, a full-frame QC PASS, all review sheets, and an explicit human attestation before creating `APPROVED-FINAL`.
- No paid API, external hosted AI model, GPU runner, or API secret is required by the new workflows.
