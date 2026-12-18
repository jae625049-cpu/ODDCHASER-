# ODDCHASER V8.0 — Environment Upgrade

1. Extract the ZIP.
2. Run `npm ci` in the project folder.
3. Run `npm run typecheck`.
4. Run `npm run qc:cine`.
5. Run `npm run qc:assets-catalog`.
6. Run `npm run qc:cine-render` to generate environment stills (requires a working Chromium/Remotion installation).

New environment IDs:
- `cine_universityCampus`
- `cine_operatingTheatre`
- `cine_outdoorTrainPlatform`

See `ODDCHASER_V8_CINEMATIC_ENVIRONMENT_ENGINEERING_REPORT.md` for the implemented scope and test limitations.
