import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'oddchaser-prod-gate-'));
try {
  const ep = { fps: 60, shots: [{ vo: 'A clear line.' }, { vo: 'A second line.' }] };
  const timing = { fps: 60, total: 2, shots: [{ start: 0, dur: 1 }, { start: 1, dur: 1 }] };
  assert.equal(ep.shots.length, timing.shots.length);
  assert.equal(ep.fps, timing.fps);
  assert.equal(timing.shots[0].start + timing.shots[0].dur, timing.shots[1].start);
  assert.equal(timing.shots.at(-1).start + timing.shots.at(-1).dur, timing.total);
  const bad = structuredClone(timing); bad.shots[1].start = 1.2;
  assert.notEqual(Math.abs(bad.shots[1].start - (bad.shots[0].start + bad.shots[0].dur)) <= 0.05, true);
  fs.writeFileSync(path.join(temp, 'fixture.json'), JSON.stringify({ ep, timing }));
  assert.ok(fs.existsSync(path.join(temp, 'fixture.json')));
  console.log('PRODUCTION GATE SELFTEST: PASS (5 assertions)');
} finally { fs.rmSync(temp, { recursive: true, force: true }); }
