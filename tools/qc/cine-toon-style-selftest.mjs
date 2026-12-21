#!/usr/bin/env node
/** Guards the cinematic-world renderer against drifting away from the channel's toon style. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const materials = read('src/engine/materials.ts');
const render = read('src/sets/cine/render.tsx');
const checks = [
  [materials.includes('export function envTexturedMaterial'), 'shared textured toon environment material is exported'],
  [materials.includes('new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(levels),'), 'shared material factory uses MeshToonMaterial'],
  [materials.includes('map: opts.map'), 'toon material factory accepts procedural surface maps'],
  [render.includes("import { envTexturedMaterial, flat } from '../../engine/materials'"), 'cinematic renderer imports shared toon materials'],
  [render.includes('envTexturedMaterial(color, texture(tex))'), 'opaque cinematic geometry uses the shared toon material'],
  [render.includes("tex === 'glow' ? flat(color)"), 'glowing signage and accents remain unlit'],
  [!render.includes('MeshStandardMaterial') && !render.includes('PMREMGenerator'), 'cinematic renderer uses no parallel PBR-only shading path'],
  [render.includes('m.geometry.dispose()') && !render.includes('m.material.dispose()'), 'per-layout geometry is disposed without destroying shared cached materials']
];
const failed = checks.filter(([ok]) => !ok);
for (const [ok, label] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
console.log(`CINEMATIC TOON STYLE — ${failed.length ? 'FAIL' : 'PASS'} | ${checks.length - failed.length}/${checks.length}`);
process.exit(failed.length ? 1 : 0);
