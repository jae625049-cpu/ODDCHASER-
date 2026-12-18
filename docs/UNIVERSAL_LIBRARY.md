# ODDCHASER Universal Library — Engine V4

The machine-readable catalogues are `data/engine/universal-library.json`, `data/engine/environment-presets.json`, `data/engine/asset-library.json`, `data/engine/shot-language.json` and `data/engine/director-rules.json`. They are cross-checked against project source by `tools/qc/universal-library-selftest.mjs` and `tools/qc/asset-catalog-selftest.mjs`.

## Registered 3D environment packs (55)

| Area | Registered environment IDs |
| --- | --- |
| Residential | `suburb`, `apartmentNight`, `home`, `bedroom`, `penthouse`, `apartments` |
| Commercial / hospitality | `showroom`, `neighborhoodRestaurant`, `shoppingMall`, `supermarket`, `bank`, `hotel`, `resort`, `restaurantKitchen` |
| Transport | `privateJet`, `airportTerminal`, `subwayStation`, `trainStation` |
| Healthcare / emergency | `hospitalCorridor`, `hospitalExterior`, `policeStation`, `fireStation`, `prison` |
| Education / knowledge | `classroom`, `cafeteria`, `schoolCampus`, `library` |
| Industry / science | `officeTower`, `factory`, `laboratory`, `warehouse` |
| Public / culture / history | `city`, `park`, `stadium`, `museum`, `courtroom`, `ancientCity`, `historicalInterior` |
| Nature / recreation | `forest`, `beach`, `desert`, `mountains`, `farm`, `underwater`, `arctic`, `zoo`, `themePark`, `concertArena` |
| Special / speculative | `rooftop`, `void`, `spaceStation`, `spaceship`, `moonBase`, `fantasyWorld`, `postApocalypticCity` |

Every ID above has a registered runtime set component and a corresponding environment preset with a default staging mark and supported lighting palettes. The 24 V4 additions are implemented in `src/sets/extendedWorlds.tsx` as deterministic Three.js procedural scenes and are wired into the indoor/outdoor registries. They are stylised, low-poly procedural environments built from the existing shared geometry kit—not photorealistic scanned assets, not marketplace downloads and not external runtime dependencies.

The main environment data is: `data/engine/universal-library.json` (capability IDs and hero identity policy), `data/engine/environment-presets.json` (environment defaults and palette variants), and `data/engine/asset-library.json` (source/provenance metadata for 55 environment packs and 47 registered scene props). The `asset-catalog-selftest` checks those catalogue entries against runtime registries and actual prop renderer cases.

## Characters, actions and cinematic language

- Cast IDs are registered in `src/cast.ts`; the current runtime catalogue contains 13 cast presets.
- The rig library in `src/engine/rig.ts` contains 45 poses and 27 face/expression presets. Acting roles are validated in `src/episode/validate.ts`.
- `src/engine/actor.ts`, `src/engine/rig.ts` and `src/episode/director.ts` provide deterministic keyed motion and auto-acting fallback. The system is not neural motion capture and does not promise studio-grade natural motion in every combination.
- `data/engine/shot-language.json` declares reusable shot intent templates. Existing camera planning and the deterministic rule-based director are used to propose shot types and camera movement.
- The hero's immutable pure-black stickman identity, cream crescent edge and small white facial line-art remain locked. No hero wardrobe changes or paid character generation service are allowed.

## Automatic story-to-shot planning

Run:

```bash
node tools/production/auto-director.mjs <episode-slug> <repository-relative-srt> [--title "Episode title"] [--force]
node tools/cloud/timing-from-srt.mjs <episode-slug> <srt-path> <original-mp3-path>
node tools/cloud/validate-episode.mjs <episode-slug> <original-mp3-path> <srt-path>
```

The director groups exact subtitle cue text into short beats, selects only registered environment IDs using the ordered Arabic/English keyword rules in `director-rules.json`, chooses a registered default mark/palette and creates camera/acting suggestions. It never calls an LLM, TTS API, paid API or remote model. It is a deterministic first draft, not semantic AI direction: ambiguous story context, non-literal metaphors and creative intent still need human editorial review. `--force` overwrites the selected episode's `episode.json`; without it the tool refuses to overwrite an existing plan.

The user's original MP3 is read as the narration source and is never regenerated or time-stretched. Timing is derived from SRT word positions and checked against the MP3 duration. The soundtrack builder may produce a separate mix file, while the original MP3 remains unchanged in `assets/`.

## Safe repair

```bash
node tools/production/repair-episode.mjs <episode-slug>
```

The repair tool makes conservative structural changes only: locks FPS at 60, fills an empty narration source ID with a local master-audio marker, replaces unsupported palettes with the registered default for that same set, and repairs invalid camera shot/move metadata. It writes a timestamped backup under `out/backups/` and a machine-readable report under `out/`. Unknown set/cast/prop IDs are reported as blockers and are never silently replaced with invented story content. It does not repair visual geometry or creative decisions.

## New episode workflow

The render workflow now accepts an episode slug, original MP3 path, SRT path and an `auto_direct` switch. For a new episode with no authored shot plan, place the files inside the repository (recommended: `assets/<slug>/voiceover.mp3` and `assets/<slug>/subtitles.srt`), set the workflow inputs to those paths, and set `auto_direct=true`. Existing hand-authored episodes should leave `auto_direct=false`. The workflow carries the validated episode plan and timing artifact to all downstream jobs, so all jobs render the same plan. Rendering remains CPU/GitHub Actions based and introduces no paid API or GPU requirement.

## Release limitations

A registry entry proves that source code implements a corresponding component; it does not prove that the set is photorealistic or visually perfect. Current V4 worlds are stylised procedural geometry. Director output is rule-based, repairs are deliberately limited, and automated signal/QC checks are not a neural understanding of every pixel. A browser-backed audit, full render, contact-sheet review and complete human playback remain mandatory before publication.
