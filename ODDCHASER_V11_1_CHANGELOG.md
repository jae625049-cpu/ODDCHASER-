# V11.1 Changelog

- Full-video decode verification and counted frame metadata added to AI technical inspection.
- Visual sample density and output frame dimensions increased; up to 36 review stills are extracted.
- Black-frame, silence, codec, resolution, frame-rate and frame-duration diagnostics are retained in a versioned JSON report.
- Production release gate now fails closed on missing report schema, decoder errors, invalid duration, no audio, black intervals, low resolution, non-60 FPS and frame-count/duration mismatch.
- Added timestamp-to-shot mapping for visual findings.
- Added exact-shot rerender command and exact-frame master replacement utility with original audio preservation and frame-count validation.
- Added synthetic integration tests for targeted replacement.
- Fixed universal environment catalogue drift by registering all 28 data-driven cinematic sets; registry now validates 83 matching environment IDs.
- Updated stale V10 version assertion so cinematic-world QC supports V10+.
