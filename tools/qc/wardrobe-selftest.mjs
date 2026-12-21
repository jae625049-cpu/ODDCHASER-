#!/usr/bin/env node
// Production wardrobe regression test. Uses the pinned TypeScript compiler; no renderer/browser required.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

async function loadTsModule(relativePath) {
  const source = fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  });
  const errors = (output.diagnostics || []).filter(d => d.category === ts.DiagnosticCategory.Error);
  assert.equal(errors.length, 0, `${relativePath} TypeScript transpilation errors: ${errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\\n')).join('; ')}`);
  const encoded = Buffer.from(output.outputText).toString('base64');
  return import(`data:text/javascript;base64,${encoded}`);
}

const [{ CAST }, wardrobe] = await Promise.all([
  loadTsModule('src/cast.ts'),
  loadTsModule('src/engine/wardrobe.ts'),
]);
const { defaultWardrobe, completeWardrobe } = wardrobe;
const hex = /^#[0-9a-f]{6}$/i;
const entries = Object.entries(CAST);
const fail = (condition, message) => assert.ok(condition, message);

fail(entries.length >= 13, 'The production cast must retain at least 13 named character identities.');
const seenTopColors = new Set();
for (const [id, cast] of entries) {
  const full = completeWardrobe(id, cast);
  fail(Boolean(full.top && full.top !== 'none'), `${id}: missing visible top garment.`);
  fail(Boolean(full.bottom && full.bottom !== 'none'), `${id}: missing visible lower garment.`);
  for (const field of ['topColor', 'accent', 'bottomColor', 'shoes']) {
    fail(typeof full[field] === 'string' && hex.test(full[field]), `${id}: invalid ${field} color.`);
  }
  fail(!seenTopColors.has(full.topColor), `${id}: top color is duplicated in the production cast.`);
  seenTopColors.add(full.topColor);
}

for (const id of ['unknown-merchant', 'custom-paramedic', 'background-guest-17']) {
  const first = defaultWardrobe(id);
  const second = defaultWardrobe(id);
  fail(JSON.stringify(first) === JSON.stringify(second), `${id}: identity wardrobe is not deterministic.`);
  fail(first.top !== 'none' && first.bottom !== 'none', `${id}: generated cast member is not fully dressed.`);
  fail(hex.test(first.topColor) && hex.test(first.bottomColor), `${id}: generated wardrobe contains an invalid color.`);
}

const partialOverride = completeWardrobe('hero', CAST.hero, { name: 'Lead', height: 0.92, topColor: '#FF00AA' });
fail(partialOverride.name === 'Lead' && partialOverride.height === 0.92, 'Episode-specific identity metadata must be preserved.');
fail(partialOverride.top === 'hoodie' && partialOverride.bottom === 'pants', 'Partial episode overrides must not erase the production wardrobe.');
fail(partialOverride.topColor === '#FF00AA', 'A valid episode-specific clothing color must be preserved.');

const accidentalNakedOverride = completeWardrobe('hero', CAST.hero, { top: 'none', bottom: 'none' });
fail(accidentalNakedOverride.top !== 'none' && accidentalNakedOverride.bottom !== 'none', 'An accidental no-clothes override must fall back to the production wardrobe.');

console.log(`WARDROBE QC — PASS | ${entries.length} registered cast identities | distinct visible outfits | deterministic fallback cast`);
