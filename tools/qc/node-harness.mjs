// Runs TypeScript engine code in plain Node (no Chromium, no Remotion bundle) by bundling it with esbuild.
// Used by the fast QC gates so registry/parser drift is caught in seconds instead of inside a browser render.
//   import { runTs } from './node-harness.mjs';  const out = await runTs('src/episode/validate.ts', ...)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const require = createRequire(path.join(ROOT, 'package.json'));

export async function bundleTs(entryRel) {
  const esbuild = require('esbuild'); // transitive dependency of @remotion/bundler (already pinned in package-lock.json)
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'oddchaser-ts-')), 'bundle.cjs');
  await esbuild.build({
    entryPoints: [path.join(ROOT, entryRel)], bundle: true, platform: 'node', format: 'cjs', outfile: out,
    loader: { '.tsx': 'tsx' }, logLevel: 'error', absWorkingDir: ROOT,
  });
  return out;
}
export async function loadTs(entryRel) {
  const out = await bundleTs(entryRel);
  return require(out);
}
export { ROOT, pathToFileURL };
