#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const actorSource = fs.readFileSync(path.join(ROOT, 'src/engine/actor.ts'), 'utf8');
const rigSource = fs.readFileSync(path.join(ROOT, 'src/engine/rig.ts'), 'utf8');
assert.ok(actorSource.includes('function solveWalkingFootPlant('), 'walking foot-contact solver must be part of production actor evaluation');
assert.ok(actorSource.includes('loco.moving && !a.strafe'), 'contact solve must be limited to grounded moving paths');
assert.ok(actorSource.includes('gaitRootOffset = planted.rootOffset'), 'root height must follow support-foot geometry');
assert.ok(rigSource.includes('export function solveLegPitchToTarget('), 'two-bone sagittal IK must be available');
const transpiled = ts.transpileModule(rigSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }, reportDiagnostics: true });
const errors = (transpiled.diagnostics || []).filter(d => d.category === ts.DiagnosticCategory.Error);
assert.equal(errors.length, 0, errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\\n')).join('; '));
const rig = await import('data:text/javascript;base64,' + Buffer.from(transpiled.outputText).toString('base64'));
for (const [down, forward] of [[0.72,0.10],[0.68,-0.18],[0.61,0.27],[0.52,-0.16]]) {
  const solution = rig.solveLegPitchToTarget(down, forward, 0.37, 0.37);
  assert.ok(solution, `target ${down}, ${forward} should be reachable`);
  const [pitch, knee] = solution;
  const upper = pitch * Math.PI / 180, lower = (pitch - knee) * Math.PI / 180;
  const actualDown = 0.37 * Math.cos(upper) + 0.37 * Math.cos(lower);
  const actualForward = 0.37 * Math.sin(upper) + 0.37 * Math.sin(lower);
  assert.ok(Math.abs(actualDown - down) < 1e-6, 'IK must reconstruct vertical target');
  assert.ok(Math.abs(actualForward - forward) < 1e-6, 'IK must reconstruct forward target');
}
assert.equal(rig.solveLegPitchToTarget(0, 0, 0.37, 0.37), undefined, 'zero-length target must be rejected');
assert.equal(rig.solveLegPitchToTarget(0.9, 0, 0.37, 0.37), undefined, 'over-extended target must be rejected');
console.log('GAIT FOOT-PLANT QC — PASS | production wiring | two-bone FK reconstruction | reach guards');
