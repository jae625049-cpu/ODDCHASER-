#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
async function loadTs(relativePath) {
  const source = fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
  const result = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }, reportDiagnostics: true });
  const errors = (result.diagnostics || []).filter(d => d.category === ts.DiagnosticCategory.Error);
  assert.equal(errors.length, 0, errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\\n')).join('; '));
  return import('data:text/javascript;base64,' + Buffer.from(result.outputText).toString('base64'));
}
const speech = await loadTs('src/engine/speech.ts');
const rig = await loadTs('src/engine/rig.ts');
const words = [['Hello', 0.10], ['world', 0.43], ['again', 0.78]];
const track = speech.buildSpeechVisemes(words, [[0, 1.2]], 1.2);
assert.ok(track.length >= 12, 'word cues should produce a multi-sample articulation track');
assert.deepEqual(track, speech.buildSpeechVisemes(words, [[0, 1.2]], 1.2), 'articulation must be deterministic');
assert.ok(track.every(k => k.t >= 0 && k.t <= 1.2 && k.open >= 0 && k.open <= 1), 'viseme keys must remain bounded');
assert.ok(track.some(k => k.open > 0.7) && track.some(k => k.open < 0.1), 'track needs open vowel and closed consonant shapes');
assert.equal(speech.buildSpeechVisemes(words, [], 1.2).length, 0, 'no speaking window must not animate a mouth');
assert.equal(speech.sampleSpeechViseme(track, -1), track[0].open);
assert.equal(speech.sampleSpeechViseme(track, 4), track.at(-1).open);
const sample = speech.sampleSpeechViseme(track, 0.22);
assert.ok(Number.isFinite(sample) && sample >= 0 && sample <= 1);
const neutral = rig.full({});
assert.deepEqual(rig.secondaryMotion(neutral, 0.25, 0, 0), neutral, 'stationary actors must not receive gait counter-motion');
const moving = rig.secondaryMotion(neutral, 0.25, 3.2, 1);
assert.deepEqual(moving, rig.secondaryMotion(neutral, 0.25, 3.2, 1), 'secondary motion must be deterministic');
assert.notDeepEqual(moving.spine, neutral.spine, 'walking must have subtle torso counter-motion');
assert.ok(Math.abs(moving.spine[0]) < 2 && Math.abs(moving.spine[1]) < 1 && Math.abs(moving.spine[2]) < 1, 'counter-motion must remain restrained');
console.log('SPEECH / SECONDARY MOTION QC — PASS | word-timed viseme-like articulation | deterministic gait counter-motion');
