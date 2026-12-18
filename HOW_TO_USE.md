# ODDCHASER — mobile-first GitHub production

The production route is GitHub Actions. You can manage it from a phone; no local computer, Colab, GPU or paid AI API is required.

## Prepare the episode

1. Upload the final master voiceover MP3 and its matching SRT subtitle file to the repository (root or an assets folder). Keep both repository-relative paths.
2. Do not replace or regenerate the narration. The MP3 is the audio master; the SRT is used for shot timing and transcript validation.
3. Open the repository's **Actions** tab and select **ODDCHASER — Universal AI Production (60 FPS)**.
4. Tap **Run workflow** and enter:
   - Episode slug (lowercase letters, numbers and hyphens).
   - Master voiceover MP3 path.
   - Matching SRT path.
5. The workflow creates a deterministic first-pass shot plan, derives exact timing, validates the transcript and assets, runs every existing quality gate, then starts 12 parallel frame shards.

## What the workflow checks

- TypeScript typecheck and the complete engine self-test suite.
- Camera, full-body framing, furniture, grounding, overlays and cinematic scene audit.
- Real Chromium 1920×1080 / 60 FPS smoke render.
- Audio mix validation at 48 kHz stereo.
- Every one of the 12 contiguous frame shards, including frame count, resolution, frame rate and SHA-256 manifest.
- Final MP4 assembly, full-frame media QC, visual-signal checks and technical video inspection.

## Download and approve

After a successful run, download the artifact named `ODDCHASER-<slug>-REVIEW-CANDIDATE`. It contains the MP4 and QC evidence. Automated checks do not replace human visual/audio review; do not publish until the candidate has been watched and approved.

**Important:** the default workflow inputs point to a 37-second technical fixture only. They are not the intended six-minute episode. For a real episode, upload its actual MP3 and matching SRT, then enter their paths when starting the workflow.
