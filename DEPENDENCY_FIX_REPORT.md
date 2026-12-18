# ODDCHASER dependency correction — verification report

## What was corrected

The project directly imports two Remotion packages in its QA/stills tools but previously relied on them being hoisted transitively by `@remotion/cli`:

- `@remotion/bundler` — now explicitly declared in `dependencies` at `4.0.539`.
- `@remotion/renderer` — now explicitly declared in `dependencies` at `4.0.539`.

The TypeScript environment also lacked an explicit Node type package declaration:

- `@types/node` — now explicitly declared in `devDependencies` at `26.6.5`.

All Remotion packages are pinned consistently to `4.0.539`. `package-lock.json` was regenerated using npm 10.9.2 / Node 22.16.0 with `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`.

## Reproducibility safeguards added

- Added `tools/qc/verify-dependencies.mjs`.
- Added `npm run deps:lock-check` to validate `package.json` against the lockfile without installing packages.
- Added `npm run deps:verify` to validate that the declared package versions are actually present after installation.
- Updated both GitHub Actions workflows to run `npm run deps:verify` immediately after `npm ci` in the preflight job and every render worker.

This makes a missing or incorrectly-versioned package fail early with a clear message, before the Remotion browser audit or shard render begins.

## Checks completed in this environment

- `npm install --package-lock-only ...` — PASS.
- `npm run deps:lock-check` — PASS; all declared Remotion packages, TypeScript and type packages match the lockfile.
- `node tools/qc/smart-layout-selftest.cjs` — PASS, 10/10.
- `node tools/qc/master-qc.cjs public/episodes/<slug>/episode.json` — TECHNICAL PASS, 105 shots, 0 static errors, 0 static warnings. This is static metadata QC, not rendered-frame approval.
- `node tools/qc/cinematic-analysis.cjs ...` — PASS, 105 shots, 0 metadata errors/review notes.
- `node tools/cloud/pipeline-selftest.mjs <slug> 12` — PASS, 1920x1080, 60 FPS, 23,816 frames, 12 contiguous shards.
- `node tools/cloud/validate-episode.mjs ...` — PASS, 105 shots, 209 SRT cues, 100% narration-token coverage.
- JavaScript syntax checks — PASS.
- JSON parsing — PASS (29 files).
- Both GitHub workflow YAML files parse and contain preflight/audio/render/assemble jobs — PASS.

## Not completed locally

A full `npm ci` was attempted but could not finish because the environment could not resolve `registry.npmjs.org`; npm logged `EAI_AGAIN` while fetching package tarballs and the install timed out. The incomplete `node_modules` folder was removed from the release archive.

Consequently, this environment did **not** complete:

- installed-package verification (`npm run deps:verify --installed` is run in CI as `npm run deps:verify` after `npm ci`);
- `npm run typecheck`;
- the Remotion QA/self-tests that load `@remotion/bundler` and `@remotion/renderer`;
- Chromium smoke rendering.

Those checks are now explicitly wired into GitHub Actions, which has network access to install the lockfile dependencies. The build is not labelled fully tested until the GitHub run executes them successfully.
