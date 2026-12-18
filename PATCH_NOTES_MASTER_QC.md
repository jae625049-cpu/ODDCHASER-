# Patch notes — Master QC upgrade

- Added an independent Master QC command for episode structure, 60 FPS lock, shot ID integrity, text payload sanity, overlay timing and overlay-zone conflicts.
- Added final-media verification for 1920x1080/60 H.264, AAC stereo/48 kHz, plus black/freeze/silence candidate detection.
- Wired static QC before rendering and final QC after assembly in both included GitHub workflows.
- Added the final QC report to the downloadable production artifact.
- Improved stat-callout fitting and news lower-third wrapping for long financial values and headlines.
- Corrected Episode 001's initial balance callout timing and moved countdown labels to the opposite upper corner to prevent a known overlay collision.
- This is not a claim of perfect visuals: browser-backed scene audit, real Chromium smoke render, final-frame inspection and human audio/visual review remain required.
