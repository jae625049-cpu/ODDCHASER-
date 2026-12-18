import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const source = fs.readFileSync(path.join(root, 'src/sets/cine/layout.ts'), 'utf8');
const lib = JSON.parse(fs.readFileSync(path.join(root, 'data/engine/procedural-asset-library.json'), 'utf8'));
const required = ['door', 'monitor', 'cabinet', 'ceilingFixture', 'crate'];
for (const name of required) {
  if (!source.includes(` ${name}(`)) throw new Error(`Missing procedural builder: ${name}`);
  if (!lib.builders[name]) throw new Error(`Missing asset catalog entry: ${name}`);
}
for (const [name, item] of Object.entries(lib.builders)) {
  if (!item.category || !Array.isArray(item.affordances) || !Array.isArray(item.materials)) throw new Error(`Invalid asset metadata: ${name}`);
}
const env = JSON.parse(fs.readFileSync(path.join(root, 'data/engine/cinematic-environments.json'), 'utf8'));
for (const key of ['doomsdayBunker', 'familyHome', 'celebrationHall']) if (!env.environments[key]) throw new Error(`Missing target environment ${key}`);
console.log(`PASS: ${required.length} implemented procedural builders; ${Object.keys(lib.builders).length} catalog entries; 3 reference-inspired environments registered.`);
