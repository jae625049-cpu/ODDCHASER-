#!/usr/bin/env node
// Geometry, mark clearance, navigation and camera checks for every configured cinematic set.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = fs.readFileSync(path.join(ROOT, 'src/sets/cine/layout.ts'), 'utf8');
const renderer = fs.readFileSync(path.join(ROOT, 'src/sets/cine/render.tsx'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { buildLayout, MATERIALS } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const { environments } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/engine/cinematic-environments.json'), 'utf8'));
const { environmentRules } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/engine/director-rules.json'), 'utf8'));
const presetIds = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/engine/environment-presets.json'), 'utf8')).environments.map(e => e.id));

const R = 0.28, CELL = 0.2;
const QUALITY = {
  boardroom: { minPrims: 70, marks: ['center', 'headOfTable', 'presentation', 'entry'], checkSeatExits: true },
  cityBusInterior: { minPrims: 70, marks: ['center', 'aisle', 'front', 'rear', 'door'], checkSeatExits: true },
  executiveElevator: { minPrims: 28, marks: ['center', 'mirror', 'doors', 'panel'] },
  rooftop: { minPrims: 45, marks: ['center', 'access', 'skyline', 'safeArea'] },
};
let failed = 0;
const check = (ok, msg) => { if (!ok) { failed++; console.log('FAIL ', msg); } };
check(/const target = pm\.fromScene\(room, 0\.03\)/.test(renderer) && /envMap: env\.texture/.test(renderer), 'cine renderer must retain the PMREM target and bind its texture');
check(/temporaryMaterials\.forEach\(material => material\.dispose\(\)\)/.test(renderer), 'cine renderer must dispose temporary PMREM panel materials');
check(/useLayoutEffect\(\(\) => \(\) => env\.dispose\(\), \[env\]\)/.test(renderer), 'cine renderer must dispose the PMREM target when the world unmounts');

for (const rule of environmentRules.filter(r => String(r.set || '').startsWith('cine_'))) {
  const id = rule.set.slice(5);
  check(Boolean(environments[id]), 'director rule "' + rule.id + '" points to missing cinematic environment "' + rule.set + '"');
  check(presetIds.has(rule.set), 'director rule "' + rule.id + '" environment "' + rule.set + '" is missing from environment presets');
  if (environments[id]) {
    const marks = buildLayout(environments[id]).marks;
    check(Boolean(marks[rule.mark]), 'director rule "' + rule.id + '" references missing mark "' + rule.mark + '" in "' + rule.set + '"');
  }
}
for (const [id, entry] of Object.entries(environments)) {
  const L = buildLayout(entry);
  check(JSON.stringify(L) === JSON.stringify(buildLayout(entry)), `${id}: not deterministic`);
  const quality = QUALITY[id];
  if (quality) {
    check(L.prims.length >= quality.minPrims, id + ': too sparse (' + L.prims.length + ' primitives; expected at least ' + quality.minPrims + ')');
    for (const mark of quality.marks) check(Boolean(L.marks[mark]), id + ': missing required mark "' + mark + '"');
  }
  for (const p of L.prims) check([...p.p, ...p.s, ...(p.r || [])].every(Number.isFinite) && p.s.every(v => v > 0) && MATERIALS[p.m], `${id}: bad primitive ${JSON.stringify(p)}`);
  // characters occupy y 0.05..1.7
  const obstacles = L.solids.filter(s => s.center[1] - s.halfExtents[1] < 1.7 && s.center[1] + s.halfExtents[1] > 0.1);
  const blocked = (x, z) => (L.interior && (Math.abs(x) > L.w / 2 - R || Math.abs(z) > L.d / 2 - R)) ||
    obstacles.some(s => Math.abs(x - s.center[0]) < s.halfExtents[0] + R && Math.abs(z - s.center[2]) < s.halfExtents[2] + R);
  for (const [name, mark] of Object.entries(L.marks)) {
    check(Array.isArray(mark) && mark.length === 3 && mark.every(Number.isFinite), id + ': mark "' + name + '" is not a finite 3D coordinate');
    if (Array.isArray(mark) && mark.length === 3) check(!blocked(mark[0], mark[2]), id + ': mark "' + name + '" overlaps geometry');
  }
  if (quality?.checkSeatExits) {
    for (const [name, seat] of Object.entries(L.seats)) {
      if (seat.exit) check(!blocked(seat.exit[0], seat.exit[2]), id + ': seat "' + name + '" exit is blocked');
    }
  }
  // flood fill from the first mark; every other mark must be walkable from it
  const key = (i, j) => `${i},${j}`, cell = m => [Math.round(m[0] / CELL), Math.round(m[2] / CELL)];
  const start = cell(Object.values(L.marks)[0]), seen = new Set([key(...start)]), q = [start];
  while (q.length) {
    const [i, j] = q.pop();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = i + a, z = j + b;
      if (seen.has(key(x, z)) || Math.abs(x * CELL) > 20 || Math.abs(z * CELL) > 20 || blocked(x * CELL, z * CELL)) continue;
      seen.add(key(x, z)); q.push([x, z]);
    }
  }
  for (const [name, m] of Object.entries(L.marks)) check(seen.has(key(...cell(m))), `${id}: mark "${name}" unreachable`);
  // a default eye-level camera in front of the centre mark must not start inside a solid
  const c = L.marks.center;
  const roomDepth = L.d / 2 - R - Math.abs(c[2]) - 0.2;
  const cameraOffset = L.interior ? Math.max(0.25, Math.min(6, roomDepth)) : 6;
  const cam = [c[0], 1.6, c[2] + cameraOffset];
  const cameraInsideRoom = !L.interior || (Math.abs(cam[0]) <= L.w / 2 - R && Math.abs(cam[2]) <= L.d / 2 - R);
  check(cameraInsideRoom, id + ': default camera position falls outside the interior room');
  check(!L.solids.some(s => [0, 1, 2].every(k => Math.abs(cam[k] - s.center[k]) < s.halfExtents[k] + 0.2)), id + ': default camera intersects geometry');
  console.log(`ok    ${id}: ${L.prims.length} prims, ${new Set(L.prims.map(p => p.m)).size} material meshes, ${Object.keys(L.marks).length} marks, ${Object.keys(L.seats).length} seats`);
}

const expanded = {
  aquarium: { template: 'aquarium', minPrims: 90, minMaterials: 5 },
  castleCourtyard: { template: 'castleCourtyard', minPrims: 55, minMaterials: 5 },
  themePark: { template: 'themePark', minPrims: 90, minMaterials: 5 },
  harbor: { template: 'harbor', minPrims: 65, minMaterials: 5 },
  greenhouse: { template: 'greenhouse', minPrims: 85, minMaterials: 5 },
  redRockCanyon: { template: 'redRockCanyon', minPrims: 65, minMaterials: 5 },
};
for (const [id, contract] of Object.entries(expanded)) {
  const entry = environments[id];
  check(Boolean(entry), `expanded world ${id}: missing cinematic environment registration`);
  if (!entry) continue;
  check(entry.template === contract.template, `expanded world ${id}: must use its own authored template, not a generic alias`);
  const L = buildLayout(entry);
  check(L.prims.length >= contract.minPrims, `expanded world ${id}: expected a substantive environment build, got ${L.prims.length} primitives`);
  check(new Set(L.prims.map(p => p.m)).size >= contract.minMaterials, `expanded world ${id}: insufficient material variety`);
  check(Object.keys(L.marks).length >= 4, `expanded world ${id}: needs multiple director staging marks`);
  const variantEntry = { ...entry, params: { ...entry.params, seed: (entry.params?.seed ?? 1) + 7919 } };
  const variantLayout = buildLayout(variantEntry);
  check(JSON.stringify(L.prims) !== JSON.stringify(variantLayout.prims), `expanded world ${id}: deterministic variant seed must alter environmental dressing`);
}

console.log(failed ? `${failed} FAILED` : `ALL PASS (${Object.keys(environments).length} environments)`);
process.exit(failed ? 1 : 0);
