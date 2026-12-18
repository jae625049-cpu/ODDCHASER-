#!/usr/bin/env node
// Deterministic tests for the auto cinematic camera planner.
const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const sourcePath = path.resolve(__dirname, '../../src/episode/camera-plan.ts');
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
const { chooseCameraMove, resolveCameraMove, resolveEpisodeCameraMoves } = sandbox.exports;
const assert = (ok, message) => { if (!ok) throw new Error(message); };

const a = chooseCameraMove('episode-shot-042', 'close', 1);
const b = chooseCameraMove('episode-shot-042', 'close', 1);
assert(a === b, 'camera move is not deterministic for the same shot ID');

const banks = {
  wide: ['craneUp', 'pullOut', 'truckL', 'truckR', 'orbitL', 'orbitR', 'track', 'drift'],
  close: ['pushIn', 'crashIn', 'truckL', 'truckR', 'orbitL', 'orbitR', 'drift'],
};
assert(banks.wide.includes(chooseCameraMove('wide-shot', 'wide', 1)), 'wide shot received an unsupported move');
assert(banks.close.includes(chooseCameraMove('close-shot', 'close', 1)), 'close shot received an unsupported move');

let previous;
const ids = Array.from({ length: 36 }, (_, i) => `ep001-shot-${String(i + 1).padStart(3, '0')}`);
const planned = ids.map(id => {
  const move = chooseCameraMove(id, 'medium', 2, previous);
  previous = move;
  return move;
});
assert(planned.every((move, i) => i === 0 || move !== planned[i - 1]), 'planner repeated adjacent camera moves');
assert(new Set(planned).size >= 5, `planner used too few move types (${new Set(planned).size})`);

const explicit = { shot: 'medium', move: 'pushIn', amount: 0.3 };
assert(resolveCameraMove(explicit, 'some-shot', 1).move === 'pushIn', 'explicitly authored move was changed');
const automatic = resolveCameraMove({ shot: 'xclose', move: 'auto' }, 'some-shot', 1);
assert(automatic.move !== 'auto' && typeof automatic.move === 'string', 'auto was not resolved to a concrete move');

const sequence = resolveEpisodeCameraMoves([
  { id: 's1', set: 'city', camera: { shot: 'wide', move: 'auto' }, actors: [{ id: 'hero' }] },
  { id: 's2', set: 'city', camera: { shot: 'wide', move: 'auto' }, actors: [{ id: 'hero' }, { id: 'friend' }] },
  { kind: 'card', card: 'title' },
  { id: 's3', set: 'city', camera: { shot: 'wide', move: 'auto' }, actors: [{ id: 'hero' }] },
]);
const sequenceMoves = [sequence[0].camera.move, sequence[1].camera.move, sequence[3].camera.move];
assert(sequenceMoves.every(move => move && move !== 'auto'), 'episode pre-pass left an auto camera move unresolved');
assert(sequenceMoves[0] !== sequenceMoves[1], 'episode pre-pass repeated adjacent auto camera moves');
assert(sequence[2].kind === 'card', 'episode pre-pass changed a card shot');

const episodePath = path.resolve(__dirname, '../../tests/fixtures/engine-validation/episode.json');
const episode = JSON.parse(fs.readFileSync(episodePath, 'utf8'));
const plannedEpisode = resolveEpisodeCameraMoves(episode.shots);
let previousEpisodeMove;
let resolvedEpisodeAutoCount = 0;
for (let i = 0; i < episode.shots.length; i++) {
  const original = episode.shots[i], plannedShot = plannedEpisode[i];
  if (original.kind === 'card') { previousEpisodeMove = undefined; continue; }
  const move = plannedShot.camera?.move || 'drift';
  if (original.camera?.move === 'auto') {
    resolvedEpisodeAutoCount++;
    assert(move !== 'auto', `episode shot ${i + 1} retained auto at render time`);
    assert(move !== previousEpisodeMove, `episode shot ${i + 1} repeats adjacent move ${move}`);
  }
  previousEpisodeMove = move;
}
assert(resolvedEpisodeAutoCount === 105, `expected 105 auto moves in episode, found ${resolvedEpisodeAutoCount}`);

console.log('CAMERA PLAN SELFTEST: PASS | deterministic | shot-aware | no adjacent repeats | authored moves preserved | timeline pre-pass | 105 episode shots');
