# ODDCHASER — Zero-cost engineering and release guide

## Operating rule

This package uses no paid AI API, hosted model endpoint, GPU rental, Meshy credit, Gemini credit, or required external account. It keeps the existing GitHub Actions + Three.js/React Three Fiber + Remotion + FFmpeg + Python workflow. Claude remains the code-review/coding assistant through the access method already available to the project; this package does not call Claude from GitHub Actions or create extra Claude usage.

“Free” does not mean unlimited: GitHub Actions minutes, artifact storage, runner time, and concurrency are subject to the repository/account plan and GitHub limits. The render still uses CPU GitHub-hosted runners and can be slow or time out on complex scenes.

## What was added

- Source/asset integrity gate: verifies Episode JSON, unique shot identifiers, 60 FPS timing, contiguous timing ranges, timing/episode shot-count agreement, narration paths constrained to the repository, subtitle cue order/content, and MP3 file signature.
- Continuous quality workflow: runs on pushes and pull requests to `main`/`master`, including dependency/lock verification, semantic TypeScript checking, engine self-tests, timeline/shard checks, static/cinematic QC, Python compile checks, and an npm audit for high/critical production dependency advisories.
- Dependabot: opens weekly npm and GitHub Actions update PRs. Updates are not auto-merged; the quality workflow must pass.
- Post-render review data: final full-frame decode/signal QC, additional sampled exposure report, and dense 2-frames-per-second contact sheets.
- Strict release promotion: the render workflow uploads `ODDCHASER-<slug>-REVIEW-CANDIDATE`. It is deliberately not labeled a final approved video.
- Human approval workflow: only after the complete MP4 is watched with sound and the review sheets/reports are checked, the separate approval workflow can create `ODDCHASER-<slug>-APPROVED-FINAL`. It rejects QC errors, warnings, missing evidence, or invalid render metadata and records the MP4 SHA-256.

## Workflows

### Render

Run `ODDCHASER — Render full episode` (or the ZIP-based one-click workflow, depending on repository layout). The workflow validates source data, builds audio, renders the 12 shards, assembles the MP4, checks media integrity and packages review evidence.

### Review

Download `ODDCHASER-<slug>-REVIEW-CANDIDATE`. Watch the entire MP4—not just a preview—with headphones or speakers. Inspect the contact sheets and the Master QC, full-frame visual QC, visual-signal, mix QC, render-info, and cinematic-analysis reports. Fix any visual/audio defect and rerender. Any warning blocks promotion by design.

### Approve

Run `ODDCHASER — Approve reviewed episode` and supply:

- `source_run_id`: numeric run ID of the render workflow that produced the review candidate.
- `confirmation`: exactly `I_WATCHED_THE_FULL_VIDEO_AND_APPROVE_RELEASE`.

The confirmation is a human attestation, not a technical test. Do not enter it until the full review is complete. Download `ODDCHASER-<slug>-APPROVED-FINAL` only after this workflow succeeds.

## AI tooling and limitations

The GitHub-hosted runner in this project is CPU-based. No large local vision or video-generation model is installed because doing so would require substantial downloads, CPU/RAM/time, and likely exceed free runner practicality. The existing deterministic cinematic director and geometry-based QC remain local. FFmpeg signal analysis can catch decode failures, black intervals, long freezes, exposure candidates, loudness and timing defects; contact sheets make visual review easier. They cannot fully understand acting quality, story logic, character emotion, object semantics, or cinematic taste.

No API-based AI visual reviewer is connected because those APIs can require paid credits or billing. The project owner asked for a strict zero-dollar operating rule. Any future AI model must be open-source, run on available hardware, have a compatible license, and pass a resource/cost review before integration.

## What “complete” means

A workflow pass is not a promise of zero defects. A release is eligible only when all automated checks pass, no QC warning remains, the complete audiovisual file is human-reviewed, and the approval workflow records the approval. A viewer can still notice subjective issues that automated checks cannot detect; keep the full review step.

## V2 cinematic engine additions

The V2 candidate adds an episode-wide deterministic camera pre-pass (`camera.move: "auto"`), an optional bounded/instanced background crowd (`crowd` on a 3D shot), and restrained fill/rim/practical lighting enhancements. It adds no new production dependency or paid API. See `ODDCHASER_ULTIMATE_ENGINE_V2_CHANGELOG.md` for exact implementation details and the local verification record, and `ODDCHASER_ULTIMATE_V2_INSTALL.txt` for GitHub merge instructions.
