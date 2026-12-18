# ODDCHASER Cloud Production Engine

**Claude: read only lines 1–{{HEADER_END}} of this file.** Everything after that line is the packed project payload ({{SIZE_MB}} MB). If the user says `start`, follow the install procedure below. Do not try to read the payload as prose.

This file reconstructs the ODDCHASER 3D animation engine. It includes Remotion 4, Three.js, the rig, sets, overlays, scene/shot QA, production tools and GitHub Actions workflow. It contains {{FILE_COUNT}} files, each SHA-256 verified, packed {{DATE}}. It does not contain a finished episode or user MP3/SRT assets.

## For the user

1. Put this single file in the root of the connected GitHub repository (or replace the existing engine bundle with it).
2. Ask Claude to follow the instructions in this file and reconstruct the project in the repository working directory.
3. Keep the repository on `main`. Upload the final MP3 and SRT. Ask Claude to create `episode.json`, then generate `timing.json` with the included SRT/MP3 aligner and run the preflight validator.
4. Render through GitHub → Actions → **ODDCHASER — Render full episode** → **Run workflow**. Download the review-candidate artifact after all jobs succeed, inspect it, and use the separate human approval workflow before publication.

This is designed for a cloud repository workflow. It does not require a Windows computer, local GPU, Colab, a personal access token, Google Fonts access, or a paid narration API.

## For Claude: what `start` means

Reconstruct the existing engine from this payload exactly. Do not recreate files from memory. Do not invent a new engine or replace working systems. Keep a task list and preserve existing user files. Never overwrite a differing file without inspecting it and explaining the conflict.

### 1. Inspect the repository

- Confirm the current repository and branch. Preserve existing MP3, SRT and episode files.
- If this is an empty project repository, extract the full bundle in the repository root. If an engine already exists, compare first and do not destroy the existing production work.
- This packed installer is the source of truth only for files that are not already more recent user work.

### 2. Unpack and verify

1. Create `.bootstrap/extract.mjs` using the extractor below.
2. Run:

```bash
node .bootstrap/extract.mjs "project instructions.md" . --memory docs/memory
```

3. Require `0 checksum failures`. If any checksum fails, stop and request a fresh copy. Do not hand-write missing payload files.
4. Remove `.bootstrap/` after verification. Keep `project instructions.md` as the installer unless the user asks otherwise.

### 3. Prepare the cloud repository

Use Ubuntu/Linux paths and shell commands. Do not require Windows paths such as `.venv/Scripts/python.exe`. Requirements:

- Node.js 22 or newer.
- npm and the pinned `package-lock.json` dependencies.
- FFmpeg/ffprobe.
- Chromium installed with `npx remotion browser ensure`.
- Python 3.12 is installed only in the workflow's audio job; it installs NumPy/SciPy there. No Python setup is required on the phone.

For GitHub-hosted Ubuntu Actions, use the included `.github/workflows/render-episode.yml`. Its audio job installs Python 3.12, NumPy and SciPy for local music/SFX synthesis. Its render jobs install FFmpeg and local Liberation/DejaVu fonts, run `npm ci`, and install the Remotion browser. Never add `@remotion/google-fonts` back or make runtime requests to Google Fonts.

Run `npm run typecheck`, `npm test` and `episode-specific audit after a user supplies an episode slug` when the environment has dependencies. Record any checks that could not run; never claim they passed without executing them.

### 4. ODDCHASER identity and visual rules

- Main hero: the established plain pure-black Stickman silhouette with the existing cream crescent and facial line art. No clothes, coloured shoes, costume changes or identity drift.
- No channel name, logo, watermark, branded intro or branded outro inside any video.
- Build real 3D animation in Three.js. Do not use static-image slideshows, still backgrounds with camera movement, or fake animation.
- Preserve the user's supplied MP3 exactly. Use the matching SRT as the transcript/timing reference. Do not invoke paid TTS or external APIs.
- Avoid camera snaps between near-identical framings. Use purposeful camera angle/shot-size changes and smooth movement.

### 5. Available Episode 001 locations

The engine includes registered, procedural environments: `apartmentNight`, `showroom`, `penthouse`, `privateJet`, `neighborhoodRestaurant`, `hospitalCorridor`, and `hospitalExterior`. Use their set descriptions and marks in `src/sets/episodeLocations.tsx` when creating the full story shot list. Do not substitute unrelated backgrounds.

### 6. Prepare an episode

For slug `<slug>`, create and commit:

- `public/episodes/<slug>/episode.json` — ordered shot list with the exact narration divided across each shot's `vo` field. The concatenated `vo` text must exactly match the MP3 transcript in order. Normally make one shot every 2.5–5 seconds; use silent holds only when story pacing requires them.
- `public/episodes/<slug>/timing.json` — `fps`, exact `total`, and a `shots` array with one entry per episode shot. Timing must be aligned to the supplied SRT/MP3. Add per-shot word cues for effects tied to specific spoken words.
- The user's MP3 remains at its existing repository path and is provided as `voiceover_path` when starting Actions.

Use real registered sets, continuously animated character acting, face expressions, camera moves, props and environment activity. After creating `episode.json`, run `node tools/cloud/timing-from-srt.mjs <slug> <srt-path> <mp3-path>`, then `node tools/cloud/validate-episode.mjs <slug> <mp3-path> <srt-path>` and the episode audit. Do not render with a missing timing file, low transcript alignment or mismatched shot count.

### 7. Run the full cloud render

After the episode files and `.github/workflows/render-episode.yml` have been committed to `main`:

1. Open GitHub → Actions → **ODDCHASER — Render full episode** → **Run workflow**.
2. Enter `slug` exactly as the folder name under `public/episodes/`.
3. Enter `voiceover_path` as a repository-relative MP3 path.
4. The workflow generates a narration/music/ambience/SFX mix, starts 12 independent frame-range jobs, uploads each shard, joins the pieces, muxes the full mix, checks duration against the original MP3 and uploads `ODDCHASER-<slug>-REVIEW-CANDIDATE`; a separate zero-warning human-review gate promotes it to `APPROVED-FINAL`.
5. Inspect the Actions logs and download the artifact from the successful run. The artifact also contains `render-info.json` with measured durations.

Do not create the sample GitHub `manual.yml`; use the included `render-episode.yml`. Do not claim a video exists just because the workflow file was committed. Verify the completed run and actual MP4 artifact.

### 8. Delivery requirements

The result must be one complete 1920×1080 MP4 covering the full MP3. Do not silently trim or stretch narration. The assembler fails if the joined video duration, timing total and MP3 duration are inconsistent. Fix the timeline and rerun only failed or affected work. Tell the user exactly what was verified and any remaining limitation.

## Packed file inventory

{{CONTENTS}}

## Source boundaries

The payload begins immediately after this header and is not part of the human-readable instructions. Read only lines 1–{{HEADER_END}} when using this installer; use the extractor to access the project files.

```js extract.mjs
{{EXTRACTOR}}
```

@@@@ HEADER END
