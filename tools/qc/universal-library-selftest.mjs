#!/usr/bin/env node
/**
 * Cross-checks the user-facing universal capability catalogue against the actual runtime source.
 * This deliberately uses only Node built-ins so it also runs on a clean CPU-only GitHub runner.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const libraryPath = path.join(ROOT, 'data/engine/universal-library.json');
const errors = [];
const checks = [];
const pass = (name, detail = '') => checks.push({ name, pass: true, detail });
const fail = (name, detail) => { checks.push({ name, pass: false, detail }); errors.push(`${name}: ${detail}`); };

function keysFromObject(source, declaration) {
  const match = source.match(declaration);
  if (!match) throw new Error(`Could not locate registry declaration: ${declaration}`);
  return [...match[1].matchAll(/^\s{2}([A-Za-z][A-Za-z0-9_]*):/gm)].map((m) => m[1]);
}
function stringsFromArray(source, declaration) {
  const match = source.match(declaration);
  if (!match) throw new Error(`Could not locate array declaration: ${declaration}`);
  return [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}
function sameMembers(label, expected, actual) {
  const exp = [...new Set(expected)].sort();
  const act = [...new Set(actual)].sort();
  const missing = act.filter((x) => !exp.includes(x));
  const stale = exp.filter((x) => !act.includes(x));
  if (missing.length || stale.length) {
    fail(label, `catalogue/runtime mismatch; missing in catalogue=[${missing.join(', ')}], no longer in runtime=[${stale.join(', ')}]`);
  } else pass(label, `${act.length} registered IDs match`);
}
function unique(label, values) {
  const dupes = values.filter((v, i) => values.indexOf(v) !== i);
  if (dupes.length) fail(label, `duplicate values: ${[...new Set(dupes)].join(', ')}`);
  else pass(label, `${values.length} unique values`);
}

let lib;
try {
  lib = JSON.parse(fs.readFileSync(libraryPath, 'utf8'));
  pass('JSON catalogue parses');
} catch (error) {
  console.error(`UNIVERSAL LIBRARY QC — FAIL\n${error.message}`);
  process.exit(1);
}

try {
  const indoor = keysFromObject(read('src/sets/indoor.ts'), /export const INDOOR_SETS:[\s\S]*?=\s*\{([\s\S]*?)\n\};/);
  const outdoor = keysFromObject(read('src/sets/outdoor.ts'), /export const OUTDOOR_SETS:[\s\S]*?=\s*\{([\s\S]*?)\n\};/);
  const packSource = read('src/sets/worldPacks.tsx');
  const indoorPack = keysFromObject(packSource, /export const INDOOR_WORLD_SETS:[\s\S]*?=\s*\{([\s\S]*?)\n\};/);
  const outdoorPack = keysFromObject(packSource, /export const OUTDOOR_WORLD_SETS:[\s\S]*?=\s*\{([\s\S]*?)\n\};/);
  const extendedSource = read('src/sets/extendedWorlds.tsx');
  const extendedIds = stringsFromArray(extendedSource, /const IDS: WorldId\[\] = \[([\s\S]*?)\];/);
  const indoorExtended = stringsFromArray(read('src/sets/indoor.ts'), /Object\.fromEntries\(\[([^\]]+)\]\.map/);
  const outdoorExtended = stringsFromArray(read('src/sets/outdoor.ts'), /Object\.fromEntries\(\[([^\]]+)\]\.map/);
  const cineConfig = JSON.parse(read('data/engine/cinematic-environments.json'));
  const cineIds = Object.keys(cineConfig.environments || {}).map((id) => `cine_${id}`);
  const setIndex = read('src/sets/index.ts');
  if (!setIndex.includes('...CINE_SETS')) fail('Cinematic environment runtime wiring', 'CINE_SETS is not spread into the runtime SETS registry');
  else pass('Cinematic environment runtime wiring', `${cineIds.length} data-driven cinematic sets are registered through CINE_SETS`);
  const actualSets = ['suburb', ...indoor, ...indoorPack, ...outdoor, ...outdoorPack, ...extendedIds, ...cineIds];
  const overlap = [...indoorExtended.filter(x => outdoorExtended.includes(x))];
  const missingRuntimeWiring = extendedIds.filter(x => !indoorExtended.includes(x) && !outdoorExtended.includes(x));
  if (overlap.length) fail('Extended environment registry wiring', `IDs appear in both indoor and outdoor registries: ${overlap.join(', ')}`);
  else pass('Extended environment registry wiring', `${indoorExtended.length} indoor and ${outdoorExtended.length} outdoor environment packs assigned`);
  if (missingRuntimeWiring.length) fail('Extended environment runtime coverage', `not connected to INDOOR_SETS or OUTDOOR_SETS: ${missingRuntimeWiring.join(', ')}`);
  else pass('Extended environment runtime coverage', `${extendedIds.length} extended procedural 3D sets connected`);
  const extendedCaseLabels = [
    ...[...extendedSource.matchAll(/case\s+'([^']+)'/g)].map((m) => m[1]),
  ];
  const missingWorldImplementations = extendedIds.filter((id) => !extendedCaseLabels.includes(id));
  if (missingWorldImplementations.length) fail('Extended environment scene implementations', `missing dedicated procedural scene case(s): ${missingWorldImplementations.join(', ')}`);
  else pass('Extended environment scene implementations', `${extendedIds.length} of ${extendedIds.length} extended worlds have dedicated procedural scene cases`);
  const catalogueSets = (lib.environments || []).map((e) => e.id);
  sameMembers('Environment registry', catalogueSets, actualSets);
  unique('Environment IDs', catalogueSets);

  const paletteSource = read('src/sets/look.tsx');
  const basePalettes = keysFromObject(paletteSource, /export const PALETTES:[\s\S]*?=\s*\{([\s\S]*?)\n\};/);
  const outdoorPalettes = keysFromObject(read('src/sets/outdoorKit.tsx'), /Object\.assign\(PALETTES,\s*\{([\s\S]*?)\n\}\);/);
  const rooftopPalettes = keysFromObject(read('src/sets/rooftop.tsx'), /Object\.assign\(PALETTES,\s*\{([\s\S]*?)\n\}\);/);
  const actualPalettes = [...new Set([...basePalettes, ...outdoorPalettes, ...rooftopPalettes])];
  sameMembers('Lighting palette registry', lib.palettes || [], actualPalettes);

  for (const env of lib.environments || []) {
    if (!env.family || !env.displayName || !env.defaultPalette || !Array.isArray(env.palettes) || !env.palettes.length || !Array.isArray(env.useCases) || !env.useCases.length) {
      fail(`Environment metadata ${env.id}`, 'family, displayName, defaultPalette, palettes and useCases are all required');
      continue;
    }
    if (!env.palettes.includes(env.defaultPalette)) fail(`Environment metadata ${env.id}`, 'defaultPalette must be included in palettes');
    for (const palette of env.palettes) if (!actualPalettes.includes(palette)) fail(`Environment metadata ${env.id}`, `references unregistered palette ${palette}`);
  }
  if ((lib.environments || []).every((e) => e.status === 'registered')) pass('Environment metadata integrity', 'all registered environment entries have complete data and valid palette references');

  const validateSource = read('src/episode/validate.ts');
  const rigSource = read('src/engine/rig.ts');
  const castSource = read('src/cast.ts');
  const typeSource = read('src/types.ts');
  sameMembers('Cast registry', lib.characters?.castIds || [], keysFromObject(castSource, /export const CAST:[\s\S]*?=\s*\{([\s\S]*?)\n\};/));
  sameMembers('Pose registry', lib.characters?.poses || [], keysFromObject(rigSource, /export const POSES:[\s\S]*?=\s*\{([\s\S]*?)\n\};/));
  sameMembers('Face/expression registry', lib.characters?.expressions || [], keysFromObject(rigSource, /export const FACES:[\s\S]*?=\s*\{([\s\S]*?)\n\};/));
  sameMembers('Prop registry', lib.props || [], stringsFromArray(validateSource, /const PROPS = \[([\s\S]*?)\];/));
  sameMembers('SFX registry', lib.audio?.sfx || [], stringsFromArray(validateSource, /export const SFX_NAMES = \[([\s\S]*?)\];/));
  sameMembers('Overlay registry', lib.overlays || [], stringsFromArray(validateSource, /const OVERLAYS = \[([\s\S]*?)\];/));
  sameMembers('Camera shot-size registry', lib.camera?.shotSizes || [], stringsFromArray(validateSource, /const SHOTS = \[([\s\S]*?)\];/));
  sameMembers('Camera move registry', lib.camera?.moves || [], stringsFromArray(validateSource, /const MOVES = \[([\s\S]*?)\];/));

  const roleMatch = validateSource.match(/\['hero','merchant','parent','medical','patient-child','hospital-staff','bystander','customer'\]/);
  if (!roleMatch) fail('Acting-role registry', 'could not find the validated supported acting-role list');
  else sameMembers('Acting-role registry', lib.characters?.actingRoles || [], roleMatch[0].match(/'([^']+)'/g).map((x) => x.slice(1, -1)));

  const particlesMatch = typeSource.match(/particles\?:\s*'([^']+)'((?:\s*\|\s*'[^']+')*)/);
  const actualParticles = particlesMatch ? [particlesMatch[1], ...[...particlesMatch[2].matchAll(/'([^']+)'/g)].map((m) => m[1])] : [];
  sameMembers('Particle effect registry', lib.visualEffects?.particles || [], actualParticles);
  const gradesMatch = typeSource.match(/grade\?:\s*'([^']+)'((?:\s*\|\s*'[^']+')*)/);
  const actualGrades = gradesMatch ? [gradesMatch[1], ...[...gradesMatch[2].matchAll(/'([^']+)'/g)].map((m) => m[1])] : [];
  sameMembers('Colour-grade registry', lib.visualEffects?.grades || [], actualGrades);

  if (lib.renderProfile?.width !== 1920 || lib.renderProfile?.height !== 1080 || lib.renderProfile?.fps !== 60 || lib.renderProfile?.audioSampleRate !== 48000 || lib.renderProfile?.audioChannels !== 2) {
    fail('Render profile', 'the catalogue must preserve 1920x1080, 60fps, 48kHz stereo');
  } else pass('Render profile', '1920x1080 / 60fps / AAC 48kHz stereo');

  if (lib.heroIdentity?.castId !== 'hero' || lib.heroIdentity?.wardrobeAllowed !== false || lib.heroIdentity?.identityMustRemainStable !== true) {
    fail('Hero identity policy', 'hero identity must remain stable and wardrobe changes must stay disabled');
  } else pass('Hero identity policy', 'stable black hero identity locked');

  unique('Unregistered environment roadmap IDs', lib.environmentFamiliesNotYetRegistered || []);
  if ((lib.environmentFamiliesNotYetRegistered || []).length) pass('Honest availability boundary', `${lib.environmentFamiliesNotYetRegistered.length} environment families are explicitly marked as not yet registered`);

} catch (error) {
  fail('Registry inspection', error.stack || error.message);
}

const report = {
  tool: 'ODDCHASER Universal Library QC',
  catalogueVersion: lib.version,
  checkedAt: new Date().toISOString(),
  summary: { passed: checks.filter((c) => c.pass).length, failed: checks.filter((c) => !c.pass).length, status: errors.length ? 'FAIL' : 'PASS' },
  checks,
  errors,
};
const outDir = path.join(ROOT, 'out');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'universal-library-qc.json'), JSON.stringify(report, null, 2));
console.log(`ODDCHASER UNIVERSAL LIBRARY QC — ${report.summary.status} | ${report.summary.passed} passed | ${report.summary.failed} failed`);
for (const check of checks) console.log(`${check.pass ? 'PASS' : 'FAIL'} ${check.name}${check.detail ? ` — ${check.detail}` : ''}`);
console.log(`Report: out/universal-library-qc.json`);
process.exit(errors.length ? 1 : 0);
