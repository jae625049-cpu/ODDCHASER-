# ODDCHASER Episode 001 — GitHub render recovery

The production workflow preserves validated shards and reruns only failed/missing shards. Each shard is uploaded with exact frame range, 1080p60 profile, source fingerprints and MP4 SHA-256.

## First run on this upgraded workflow

Run `ODDCHASER — One-click Episode 001 (60 FPS)` with:
- `shards`: `0,1,2,3,4,5,6,7,8,9,10,11`
- `reuse_run_id`: empty
- `assemble_only`: false

Even if one or more shards fail, the collection/assembly job attempts to preserve successful artifacts in `oddchaser-<slug>-shard-pool`. The workflow stays failed until all 12 shards exist and the final assembly/QC passes. A successful render produces a `REVIEW-CANDIDATE`, not an approved publication file.

## Resume failed shards

1. Open the failed GitHub Actions run and note its numeric run ID.
2. Read the missing shard indexes from the `assemble` job log or `shard-pool-report.json` artifact.
3. Start the workflow again with `shards` set to only the missing indexes (example: `3,7`) and `reuse_run_id` set to the run ID from step 1. Leave `assemble_only` false.
4. The selected workers render only those indexes. The assembler merges them with previous artifacts only when source fingerprints and checksums still match.
5. Use the newest run ID for each subsequent retry because it contains the newest consolidated shard pool.

## Reassemble without rendering

If all 12 shards are present but final mux/QC failed:
- Leave the `shards` field at its default.
- Set `reuse_run_id` to the run ID containing the complete pool.
- Set `assemble_only` to true.

This skips the 12 render workers and reassembles/QCs the saved pool. Preflight and audio validation still run.

## Safety

- Shard/pool artifacts: 7-day retention. Final MP4/QC artifacts: 14 days.
- Shards from a different engine ZIP/source, episode JSON, timing JSON, frame range, resolution, FPS or MP4 hash are rejected.
- Old shards without manifests are intentionally not trusted for cross-run reuse. The first full run after this update creates the manifests and pool.
- If render-affecting code, episode, timing, voiceover or SRT changes, the fingerprint changes; render all 12 shards again.


## Human release approval

1. Download the `ODDCHASER-<slug>-REVIEW-CANDIDATE` artifact and watch the full MP4 with sound.
2. Inspect every contact sheet plus the Master QC, full-frame QC, mix QC and visual-signal reports.
3. Resolve all warnings and rerender if necessary.
4. Run `ODDCHASER — Approve reviewed episode`, enter the source render run ID, and provide the exact phrase `I_WATCHED_THE_FULL_VIDEO_AND_APPROVE_RELEASE`.
5. The workflow rejects any candidate with QC errors/warnings, missing contact sheets, or invalid render metadata. A successful run uploads `ODDCHASER-<slug>-APPROVED-FINAL`.
