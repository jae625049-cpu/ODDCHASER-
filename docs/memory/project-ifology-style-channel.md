---
name: project-oddchaser-engine
description: "ODDCHASER 3D animated-film engine: pure-black Stickman, Remotion + Three.js, user-supplied narration MP3/SRT and GitHub Actions cloud rendering"
metadata:
  node_type: project
  type: project
  modified: 2026-12-11
---

ODDCHASER makes cinematic 3D animated "What If" films using Remotion 4, Three.js and React Three Fiber. The hero is the user's established pure-black Stickman with the existing face and cream crescent; keep that same identity in every episode. The character has no clothes or coloured shoes. Never add channel name, logo, watermark, branded intro or branded outro inside a video.

The user manages production from a phone. The supported primary workflow is GitHub repository + GitHub Actions. Do not require a Windows desktop, local GPU, Colab or local terminal for full-episode rendering. The Actions workflow uses parallel CPU-based Ubuntu jobs and assembles a complete MP4 artifact.

The user supplies the final narration MP3 and matching SRT. Preserve the audio file exactly. Use the SRT to align the visual shot plan and generate `timing.json`; do not call paid TTS APIs or rewrite narration.

The engine uses Remotion 4 + Three.js for 3D animation and Python for optional local audio tools. Keep all procedural 3D sets deterministic and free of runtime external model/image downloads. Google Fonts are not required: use system font stacks and the local Liberation/DejaVu fonts installed by the workflow.

Episode 001's custom sets: `apartmentNight`, `showroom`, `penthouse`, `privateJet`, `neighborhoodRestaurant`, `hospitalCorridor`, `hospitalExterior`.

Final output: 1920×1080 MP4. Do a numerical audit before rendering, then inspect the rendered result and fix visible defects. Keep camera movement smooth; never cut between nearly identical framings.
