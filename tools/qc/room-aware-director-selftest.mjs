#!/usr/bin/env node
// Regression test: bounded interiors must not receive an impossible establishing camera.
import fs from 'node:fs';
import { parseSrt, directStory } from '../production/lib/story-director-core.mjs';
const read = p => JSON.parse(fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8'));
const lexicon = read('data/engine/story-lexicon.json');
const rules = read('data/engine/director-rules.json');
const presets = read('data/engine/environment-presets.json');
const library = read('data/engine/universal-library.json');
const roomSet = {
  interior: true,
  marks: { center: [0, 0, 0], corridor: [0, 0, 2] },
  furniture: {},
  room: { min: [-8, 0, -6], max: [8, 4.2, 40] },
};
const poses = [...new Set(Object.values(lexicon.moods).flatMap(m => m.poses || []).concat(['stand','relaxed','sit','sitThink','sitSlump','thinking','phone','focus','explain','point','wave','shocked','scared','determined','confident','power','reach','shrug','armsCrossed','sad','defeated','cry','celebrate','fistPump','stretch','hide','crouch','sleep','lie','kneel','fight','punch','catch','holdOut','typing','cheer','bow','lean','hug','carry','facepalm','pointUp']))];
const faces = [...new Set(Object.values(lexicon.moods).map(m => m.face).concat(['neutral','happy','smile','worried','sad','shocked','scared','determined','focused','confused','surprised','tired','angry','awe','smirk','bliss']))];
const registry = {
  sets: { laboratory: roomSet }, poses, faces,
  cast: ['hero','scientist'], props: ['phone','book','cup','laptop'],
  sfx: ['boom','thud','footsteps','heartbeat','chime','wind','whoosh','click'],
};
const roomRules = { ...rules, defaults: { ...rules.defaults, set: 'laboratory' }, environmentRules: [{ id: 'lab', set: 'laboratory', mark: 'center', keywords: ['laboratory','lab','research'] }] };
const cues = parseSrt('1\n00:00:00,000 --> 00:00:03,000\nThe scientist entered the laboratory.\n\n2\n00:00:03,100 --> 00:00:06,000\nThe experiment suddenly failed.\n');
const result = directStory({ cues, registry, library, presets, rules: roomRules, lexicon });
const bad = result.shots.filter(s => s.camera.shot === 'establishing' || ((s.camera.shot === 'wide' || s.camera.shot === 'full') && (s.camera.fov || 0) < 68));
if (bad.length) {
  console.error(`FAIL room-aware camera: ${bad.length} interior shot(s) retained an unsafe establishing/narrow lens.`);
  process.exit(1);
}
const episode = read('tests/fixtures/engine-validation/episode.json');
const shot7 = episode.shots[6];
if ((shot7.overlays || []).some(o => o.type === 'label' && /24 HOURS|FINAL TRANSFER/.test(o.text || ''))) {
  console.error('FAIL fixture contamination: episode-specific overlay text found in engine QA fixture.');
  process.exit(1);
}
console.log(`PASS room-aware camera: ${result.shots.length} bounded-interior shots use contained wide/medium coverage.`);
console.log('PASS generic QA fixture contains no episode-specific overlay copy.');
