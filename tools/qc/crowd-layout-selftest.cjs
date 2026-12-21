#!/usr/bin/env node
// Deterministic, bounded tests for the optional instanced background-crowd layout.
const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const sourcePath = path.resolve(__dirname, '../../src/engine/crowd-layout.ts');
const source = fs.readFileSync(sourcePath, 'utf8');
const compiled = ts.transpileModule(source, {
  fileName: sourcePath,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  reportDiagnostics: true,
});
const errors = (compiled.diagnostics || []).filter(d => d.category === ts.DiagnosticCategory.Error);
if (errors.length) throw new Error(errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n'));
const sandbox = { exports: {}, require };
new Function('exports', 'require', compiled.outputText)(sandbox.exports, sandbox.require);
const { createCrowdLayout, normalizeCrowdSpec } = sandbox.exports;
const assert = (ok, message) => { if (!ok) throw new Error(message); };

const spec = { count: 24, center: [1, 0, -8], width: 14, depth: 6, seed: 42, activity: 'walk', palette: ['#112233', '#aabbcc'] };
const a = createCrowdLayout(spec);
const b = createCrowdLayout(spec);
assert(a.length === 24, 'crowd count was not respected');
assert(JSON.stringify(a) === JSON.stringify(b), 'crowd layout is not deterministic');
assert(a.every(p => Number.isFinite(p.x) && Number.isFinite(p.z) && Number.isFinite(p.height) && Number.isFinite(p.yaw)), 'crowd contains non-finite transforms');
assert(a.every(p => ['#112233', '#aabbcc'].includes(p.color)), 'crowd top-clothing colour escaped configured palette');
assert(a.every(p => /^#[0-9a-f]{6}$/i.test(p.bottomColor) && p.bottomColor !== p.color), 'crowd members must have a separate valid trouser colour');
assert(a.every(p => p.bottomColor === createCrowdLayout(spec).find(q => q.x === p.x && q.z === p.z)?.bottomColor), 'crowd outfit colors are not deterministic');
const capped = normalizeCrowdSpec({ count: 999999, width: 999, depth: -9, scale: 9, palette: ['bad', '#ffffff'] });
assert(capped.count === 120, 'crowd count is not safely capped at 120');
assert(capped.width === 80 && capped.depth === 0.5 && capped.scale === 1.4, 'crowd dimensions/scale are not clamped');
assert(capped.palette.length === 1 && capped.palette[0] === '#ffffff', 'invalid palette entries were not removed');
const empty = createCrowdLayout({ count: 0 });
assert(empty.length === 0, 'zero-count crowd should produce no instances');
console.log('CROWD LAYOUT SELFTEST: PASS | deterministic | bounded | safe palette | zero-count safe');
