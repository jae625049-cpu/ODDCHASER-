# ODDCHASER V11.0 — AI Cinematic Production Upgrade

## Added
- Offline FFprobe/FFmpeg video inspection with metadata, frame sampling, black-interval and audio-silence checks.
- Optional Claude vision review adapter. Explicit invocation and API key required; sends sampled still images only.
- Approval-gated cut-only EDL editor. It never overwrites the source video.
- Production gate that blocks technical errors and never auto-approves artistic quality.
- Pipeline self-test and operating/privacy documentation.

## Boundaries
This release adds an AI-assisted review/edit workflow, not a claim of fully autonomous editing. Claude recommendations are advisory. Current editor supports cut-only assembly, not frame-level animation repair, automatic lip-sync correction, generated replacement shots, or guaranteed audio crossfades. No zero-error guarantee is technically supportable.

## Validation
Run `npm run qc:ai-pipeline` for syntax and gate tests. Run `npm run ai:inspect -- <video.mp4> [slug]` on an actual rendered video to validate FFmpeg/FFprobe availability and generate a report. Run `npm run typecheck` and the full `npm test` after installing dependencies. Full Remotion render was not executed as part of this source-only upgrade.
