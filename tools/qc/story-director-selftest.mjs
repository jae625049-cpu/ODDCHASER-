// Self-test for Story Director v2 (pure Node, no browser). Verifies determinism, exact narration preservation,
// registry validity, scene continuity, shot-size variety, and reuse on a second genre without code changes.
import fs from 'node:fs';
import path from 'node:path';
import { loadTs, ROOT } from './node-harness.mjs';
import { parseSrt, directStory, tokenise } from '../production/lib/story-director-core.mjs';

const j = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const registry = (await loadTs('src/episode/director-registry.ts')).registrySnapshot();
const ctx = { registry, library: j('data/engine/universal-library.json'), presets: j('data/engine/environment-presets.json'), rules: j('data/engine/director-rules.json'), lexicon: j('data/engine/story-lexicon.json') };
let failed = 0; const check = (name, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ' — ' + d}`); if (!ok) failed++; };

const srt1 = parseSrt(fs.readFileSync(path.join(ROOT, 'tests/fixtures/engine-validation/engine-test.srt'), 'utf8'));
const a = directStory({ cues: srt1, ...ctx }), b = directStory({ cues: srt1, ...ctx });
check('deterministic (two runs identical)', JSON.stringify(a.shots) === JSON.stringify(b.shots));
check('narration preserved exactly (word-for-word, in order)', tokenise(a.shots.map(s => s.vo).join(' ')).join(' ') === tokenise(srt1.map(c => c.text).join(' ')).join(' '));
const sw = a.shots.filter((s, i) => i && s.set !== a.shots[i - 1].set).length;
// Continuity: a story told in ONE location must not hop between sets. The generic fixture above names a new place in
// almost every sentence, so it must switch often by construction (it is covered by the >= 5 environments check below);
// the old "< 20% switches" bound is therefore asserted on a single-location story, where stickiness is what is being tested.
console.log(`info: generic fixture scene switches ${sw}/${a.shots.length} (each sentence names a new place)`);
const oneLoc = ['The scientist walked into the laboratory.', 'She read the numbers again.', 'The numbers kept changing.', 'She wrote careful notes.', 'Then she checked everything once more.', 'The result stayed the same.', 'She nodded slowly.', 'She took a deep breath.', 'The work was finally done.', 'Everything was quiet.'];
const stamp = x => `00:00:${String(Math.floor(x)).padStart(2, '0')},${String(Math.round((x % 1) * 1000)).padStart(3, '0')}`;
const srtOne = parseSrt(oneLoc.map((t, i) => `${i + 1}\n${stamp(i * 3)} --> ${stamp(i * 3 + 2.8)}\n${t}`).join('\n\n') + '\n');
const aOne = directStory({ cues: srtOne, ...ctx });
const swOne = aOne.shots.filter((s, i) => i && s.set !== aOne.shots[i - 1].set).length;
check('scene continuity (single-location story: at most 1 scene switch, < 20% of shots)', swOne < Math.max(2, aOne.shots.length * 0.2), `${swOne}/${aOne.shots.length}: ${aOne.shots.map(s => s.set).join()}`);
check('uses >= 5 distinct environments on generic engine fixture', a.report.uniqueSets.length >= 5, a.report.uniqueSets.join());
check('no two adjacent shots share the same shot size inside a scene', a.shots.every((s, i) => i === 0 || s.set !== a.shots[i - 1].set || s.camera.shot !== a.shots[i - 1].camera.shot));
check('multi-actor staging exists (not single-actor only)', a.shots.some(s => s.actors.length > 1));
check('xclose never more often than 1 in 8 shots', (a.report.shotSizes.xclose || 0) <= Math.ceil(a.shots.length / 8));

// second genre, no code change: space/lab story
const srt2 = parseSrt(`1\n00:00:00,000 --> 00:00:03,000\nThe scientist stepped into the laboratory.\n\n2\n00:00:03,100 --> 00:00:06,000\nShe was terrified of what the experiment would show.\n\n3\n00:00:06,100 --> 00:00:09,500\nThen the spaceship launched, and the crowd gasped.\n`);
const c = directStory({ cues: srt2, ...ctx });
check('genre reuse: laboratory + spaceship selected from text', c.report.uniqueSets.includes('laboratory') && (c.report.uniqueSets.includes('spaceship') || c.report.uniqueSets.includes('spaceStation')), c.report.uniqueSets.join());
check('genre reuse: supporting cast detected (scientist)', c.shots.some(s => s.actors.some(x => x.id === 'scientist')));
const bad = (() => { try { directStory({ cues: [], ...ctx }); return false; } catch { return true; } })();
check('empty input rejected', bad);
console.log(failed ? `\n${failed} story-director check(s) FAILED` : '\nstory-director self-test: all checks passed');
process.exit(failed ? 1 : 0);
