# Cinematic environment system

22 environments, available as ordinary sets: `"set": "cine_office"` in episode.json.
Previews: `docs/cinematic-previews/`. Marks for each set are listed in its `description`.

## Install / test
    npm ci
    npm run typecheck
    npm run qc:cine          # geometry, marks, navigation, default camera (no browser)
    npm run qc:cine-render   # one still per environment in out/cine (needs Chromium; BROWSER=/path to override)

## Add or customise (no source changes)
Edit `data/engine/cinematic-environments.json`:

    "nightOffice": { "template": "office",
      "params": { "palette": "interiorNight", "seed": 12, "colors": { "carpet": "#303845" } } }

Then use `"set": "cine_nightOffice"`.

| param | effect |
|---|---|
| style | home: apartment/luxury; school: classroom/lecture/library; dining: restaurant/cafe/mall; transit: airport/rail; nature: forest/mountain/beach/desert; scifi: interior/city; historic: stone/brick |
| width, depth, height | enlarge a room shell, up to 1.6x (furniture is not re-spaced) |
| density | 0.3–1, affects trees, rocks, tables and some props |
| seed | deterministic dressing variation |
| palette | any key of PALETTES in src/sets/look.tsx |
| particles | none, dust, snow, rain, glow |
| colors | override any material key in src/sets/cine/layout.ts (#rrggbb) |

Templates: city, residential, home, office, school, hospital, factory, dining, transit, nature, scifi, futureCity, historic.
A new template type does need code (`TEMPLATES` in layout.ts).

## Rendering
Merged mesh per material, world-scaled procedural textures, standard PBR surfaces, reflections from a
generated environment map, contact shading under props, point lights and particles. The character,
lighting rig, sky, fog and grade are the engine's existing ones.


## Expanded environments and procedural asset families (V8 environment upgrade)

New reusable environments are available as `cine_universityCampus`, `cine_operatingTheatre`, and `cine_outdoorTrainPlatform`. They are also registered in `data/engine/environment-presets.json` for director discovery. The reusable procedural asset families are catalogued in `data/engine/cinematic-asset-library.json`.

The material system now includes stainless steel, ceramic, rubber, foliage, pavement and safety finishes, with procedural detail/bump response. This remains stylized procedural 3D; it is not photogrammetry, ray tracing, or physically based global illumination.
