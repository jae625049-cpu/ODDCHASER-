# ODDCHASER — Production Environment Upgrade

## Scope
This additive change extends the primary `main` production engine. It does not create a demo branch and does not start a video render.

## Cartoon 3D visual pipeline
- Data-driven cinematic environments now use the same shared `MeshToonMaterial` stepped-gradient shading family as the established stickman world.
- Existing procedural surface-detail maps remain as subtle texture maps, while opaque environment geometry no longer uses a separate PBR/PMREM renderer.
- Glowing signs, screens and practical accents remain unlit for clear graphic readability.
- Shared cached materials are not disposed by individual scene instances.

## New dedicated scenes
- `cine_jewelryStore` — illuminated luxury jewellery boutique.
- `cine_electronicsStore` — electronics and phone shop with display screens.
- `cine_fashionBoutique` — clothing boutique with garment displays.
- `cine_carShowroom` — automotive showroom with three display vehicles.
- `cine_policeInterrogation` — police interview / interrogation room.
- `cine_subwayCarriage` — inside a metro carriage with a clear aisle and side seating.
- `cine_bankVault` — secured bank vault with a circular locking door.

These scenes use deterministic 3D geometry and the same marks, furniture, solids and camera-blocker generation path as the existing cinematic layouts.

## Production integration
- All seven IDs are synchronized across cinematic environments, environment presets, the universal library and the asset catalogue.
- Specific English and Arabic director rules are placed before broader rules, so precise scene requests are not swallowed by generic bank, train, shopping or police matches.
- The environment expansion static QC was extended, and a toon-renderer regression test was added to `npm test` and the existing main-branch Core Engine CI workflow.
- No new runtime dependencies, external assets, paid model services, or remote downloads were introduced.

## Verification boundary
Source and catalogue consistency checks are included in the existing GitHub CI. This commit does **not** claim that camera framing or visual composition has been human-approved. No Remotion stills or full episode were rendered in this change. After CI passes, visual review should cover the seven new scenes and representative existing locations (home, school, bank, airport, train, beach and city) before final production approval.
