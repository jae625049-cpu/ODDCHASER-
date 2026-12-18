#!/usr/bin/env node
// Renders one still per cinematic environment through the real SetLab composition.
// Usage: node tools/qc/cine-render-stills.mjs [outDir] [ids...]   (BROWSER=/path overrides Chromium)
import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition, openBrowser } from '@remotion/renderer';

const out = process.argv[2] || 'out/cine';
const all = Object.keys(JSON.parse(fs.readFileSync('data/engine/cinematic-environments.json', 'utf8')).environments);
const ids = process.argv.length > 3 ? process.argv.slice(3) : all;
const outdoor = { downtown: [[4, 3.5, 17], [0, 5, -8]], street: [[5, 3.2, 13], [0, 1.8, -8]], futureCity: [[3, 2.5, 14], [0, 9, -14]], ancientForum: [[5, 3, 9], [0, 3, -10]] };
fs.mkdirSync(out, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const chromiumOptions = { gl: 'swangle' };
const puppeteerInstance = await openBrowser('chrome', { browserExecutable: process.env.BROWSER || null, chromiumOptions });
let failed = 0;
for (const id of ids) {
  const interior = !(id in outdoor) && !['forest', 'mountain', 'beach', 'desert'].includes(id);
  const [pos, look] = outdoor[id] || (interior ? [[2.2, 2.3, 8.6], [-0.4, 1.1, -2]] : [[1, 2.4, 11], [0, 2.2, -10]]);
  const inputProps = { set: `cine_${id}`, cam: { pos, look, fov: 48 }, hero: 'center' };
  const errors = [];
  const t0 = Date.now();
  try {
    const composition = await selectComposition({ serveUrl, id: 'SetLab', inputProps, puppeteerInstance });
    await renderStill({ serveUrl, composition, inputProps, frame: 30, output: `${out}/${id}.png`, puppeteerInstance, chromiumOptions, scale: 0.5,
      onBrowserLog: l => { if (l.type === 'error') errors.push(l.text); } });
    console.log(`ok ${id} ${Date.now() - t0}ms ${errors.length ? 'ERRORS: ' + errors[0].slice(0, 300) : ''}`);
    if (errors.length) failed++;
  } catch (e) { failed++; console.log(`FAIL ${id}: ${e.message.slice(0, 400)}`); }
}
await puppeteerInstance.close({ silent: true });
process.exit(failed ? 1 : 0);
