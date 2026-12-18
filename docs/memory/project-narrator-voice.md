---
name: project-narration-input
description: "Narration is supplied by the user as a final MP3 with matching SRT; preserve it exactly and do not invoke paid TTS."
metadata:
  node_type: project
  type: project
  modified: 2026-12-11
---

The user supplies the exact final voiceover MP3 and matching SRT for each episode. Treat the MP3 as the audio master and the SRT as the transcript/timing reference. Never rewrite, shorten, regenerate, time-stretch or replace the supplied narration unless explicitly requested. Do not use Fish Audio or any paid TTS/external voice API for this project.
