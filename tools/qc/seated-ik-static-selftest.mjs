import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const actor = fs.readFileSync(path.join(root, 'src/engine/actor.ts'), 'utf8');
const tests = fs.readFileSync(path.join(root, 'src/episode/selftest.ts'), 'utf8');
const audit = fs.readFileSync(path.join(root, 'src/episode/audit.ts'), 'utf8');
const episode = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/engine-validation/episode.json'), 'utf8'));
const checks = [
  ['seat-aware FK knee solver exists', /function solveSeatedFeet\(/.test(actor)],
  ['solver searches deterministic bounded pitch range and preserves the knee-to-thigh relation', /base\[0\] - 75/.test(actor) && /base\[0\] \+ 24/.test(actor) && /kneeOffset = base\[2\] - base\[0\]/.test(actor) && /pitch \+= 1/.test(actor)],
  ['solver preserves authored seat hip anchor', /restHipY/.test(actor) && /seatHeight - \(HIP_H \+ restHipY\) \* scale/.test(actor)],
  ['solver runs only while fully seated', /supportActive && support && restPose && releaseK === 0/.test(actor)],
  ['dynamic FK regression test covers varied seat heights and body scales', /seat-aware knee IK keeps tall and short actors grounded/.test(tests)],
  ['audit still reports actual sole penetration (not suppressed)', /lowestSole < -0\.025/.test(audit)],
];
for (const shotNo of [8, 25, 51, 96]) {
  const shot = episode.shots[shotNo - 1];
  const seated = (shot?.actors || []).some(a => a.support && ['sit', 'sitThink', 'sitSlump'].includes(a.support.pose || a.pose));
  checks.push([`Fixture shot ${shotNo} retains explicit furniture support`, Boolean(seated)]);
}
let failed = 0;
for (const [name, pass] of checks) { console.log(`${pass ? 'PASS' : 'FAIL'} ${name}`); if (!pass) failed++; }
console.log(`SEATED IK STATIC SELFTEST: ${checks.length - failed}/${checks.length} passed`);
if (failed) process.exit(1);
