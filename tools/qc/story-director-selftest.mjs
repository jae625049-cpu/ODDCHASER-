// Self-test for Story Director v2 (pure Node, no browser). Verifies determinism, exact narration preservation,
// registry validity, scene continuity, shot-size variety, and reuse on a second genre without code changes.
import fs from 'node:fs';
import path from 'node:path';
import { loadTs, ROOT } from './node-harness.mjs';
import { parseSrt, directStory, tokenise, extractQuantity } from '../production/lib/story-director-core.mjs';

const j = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const registry = (await loadTs('src/episode/director-registry.ts')).registrySnapshot();
const ctx = { registry, library: j('data/engine/universal-library.json'), presets: j('data/engine/environment-presets.json'), rules: j('data/engine/director-rules.json'), lexicon: j('data/engine/story-lexicon.json') };
let failed = 0; const check = (name, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ' — ' + d}`); if (!ok) failed++; };
check('runtime registry exports bed/table footprints for deterministic actor staging', Array.isArray(registry.sets.hospitalCorridor.furniture.bedB.halfExtents) && registry.sets.hospitalCorridor.furniture.bedB.halfExtents.length === 3);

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
const variantStableWithinScenes = a.shots.every((shot, i) => i === 0 || shot.set !== a.shots[i - 1].set || shot.variant === a.shots[i - 1].variant);
check('environment dressing variant remains locked across consecutive shots in one scene', variantStableWithinScenes, a.shots.map(s => `${s.set}:v${s.variant}`).join(' → '));
const variantChangesOnNewScene = a.shots.some((shot, i) => i > 0 && shot.set !== a.shots[i - 1].set && shot.variant !== a.shots[i - 1].variant);
check('a new scene can receive a distinct deterministic environment variant', variantChangesOnNewScene, a.shots.map(s => `${s.set}:v${s.variant}`).join(' → '));
check('single-location story keeps one environment dressing variant throughout', aOne.shots.every(shot => shot.variant === aOne.shots[0].variant));

// Topic mentions of other places must not move the camera to those places.
const financeBeats = [
  'The founder is working in the office.',
  'The company valuation rises to fifty million dollars.',
  'Investors compare the bank account with last year.',
  'The market value keeps climbing.',
  'The business is becoming more profitable.',
  'The founder reviews the numbers on his desk.'
];
const srtFinance = parseSrt(financeBeats.map((t, i) => `${i + 1}\n${stamp(i * 3)} --> ${stamp(i * 3 + 2.8)}\n${t}`).join('\n\n') + '\n');
const finance = directStory({ cues: srtFinance, ...ctx });
const financeSwitches = finance.shots.filter((s, i) => i && s.set !== finance.shots[i - 1].set).length;
check('topic mentions (bank account / market value) do not cause false location changes', financeSwitches === 0, finance.shots.map(s => s.set).join(' → '));

const contextualLocationSrt = parseSrt([
  'At the cafe, Maya is serving coffee.',
  'Her mom has been in the hospital for months.',
  'At work, my boss announces layoffs.',
  'The biggest client walks into the office.'
].map((t, i) => `${i + 1}\n${stamp(i * 3)} --> ${stamp(i * 3 + 2.8)}\n${t}`).join('\n\n') + '\n');
const contextualLocation = directStory({ cues: contextualLocationSrt, ...ctx });
check('a relative hospital-status reference does not teleport the current cafe scene', contextualLocation.shots[1].set === contextualLocation.shots[0].set && contextualLocation.shots[1].set !== 'hospitalCorridor', contextualLocation.shots.map(s => s.set).join(' → '));
check('the explicit at-work cue moves the scene to the office and preserves it', contextualLocation.shots[2].set === 'officeTower' && contextualLocation.shots[3].set === 'officeTower', contextualLocation.shots.map(s => s.set).join(' → '));

const attributedDialogue = directStory({ cues: parseSrt(`1
00:00:00,000 --> 00:00:02,800
My dad used to say, “You can be kind and still be strong.”

2
00:00:03,000 --> 00:00:05,800
I still remember those words.
`), ...ctx });
const attributedShot = attributedDialogue.shots.find(s => s.actors.some(actor => actor.id === 'dad'));
const dadSpeaker = attributedShot?.actors.find(actor => actor.id === 'dad');
const dadTarget = attributedShot?.camera.target;
check('quoted dialogue is assigned only to the explicitly attributed supporting speaker', Boolean(dadSpeaker?.talk?.length), JSON.stringify(attributedShot?.actors.map(actor => ({id:actor.id,talk:actor.talk}))));
check('camera coverage follows the quoted supporting speaker instead of defaulting to the hero', dadTarget === 'dad' || (Array.isArray(dadTarget) && dadTarget.includes('dad')), JSON.stringify(dadTarget));

const narratorDialogue = directStory({ cues: parseSrt(`1
00:00:00,000 --> 00:00:02,800
I told my dad, “You can be kind and still be strong.”

2
00:00:03,000 --> 00:00:05,800
He smiled and nodded.
`), ...ctx });
check('a quote spoken by the narrator does not make the mentioned dad falsely talk', !narratorDialogue.shots.some(s => s.actors.some(actor => actor.id === 'dad' && actor.talk?.length)), JSON.stringify(narratorDialogue.shots.map(s => s.actors.map(actor => ({id:actor.id,talk:actor.talk})))));


const transitionSrt = parseSrt([
  'The founder remains in the office.',
  'Then he walks into the bank.',
  'The bank manager reviews the documents.'
].map((t, i) => `${i + 1}\n${stamp(i * 3)} --> ${stamp(i * 3 + 2.8)}\n${t}`).join('\n\n') + '\n');
const transition = directStory({ cues: transitionSrt, ...ctx });
check('explicit physical transition selects the new bank location', transition.shots[1].set === 'bank' && transition.shots[2].set === 'bank', transition.shots.map(s => s.set).join(' → '));

const statSrt = parseSrt([
  'A founder enters the office.',
  'The company was worth fifty million dollars.'
].map((t, i) => `${i + 1}\n${stamp(i * 3)} --> ${stamp(i * 3 + 2.8)}\n${t}`).join('\n\n') + '\n');
const statEpisode = directStory({ cues: statSrt, ...ctx });
check('generated financial stat is explicitly owned by the visible hero character', statEpisode.shots.some(s => (s.overlays || []).some(o => o.type === 'stat' && o.actor === 'hero')), JSON.stringify(statEpisode.shots.map(s => s.overlays || [])));

const namedStatSrt = parseSrt([
  'The scientist steps into the laboratory.',
  'The scientist is worth fifty million dollars.'
].map((t, i) => `${i + 1}\n${stamp(i * 3)} --> ${stamp(i * 3 + 2.8)}\n${t}`).join('\n\n') + '\n');
const namedStatEpisode = directStory({ cues: namedStatSrt, ...ctx });
check('financial stat follows the explicitly named supporting character', namedStatEpisode.shots.some(s => (s.overlays || []).some(o => o.type === 'stat' && o.actor === 'scientist')), JSON.stringify(namedStatEpisode.shots.map(s => ({ actors:s.actors.map(a => a.id), overlays:s.overlays || [] }))));

check('compound financial amount parses ninety-one billion correctly', extractQuantity('ninety-one billion dollars', ctx.lexicon)?.value === '$91B', JSON.stringify(extractQuantity('ninety-one billion dollars', ctx.lexicon)));
check('negative compound amount preserves its negative sign', extractQuantity('minus eighteen thousand four hundred and twenty dollars', ctx.lexicon)?.value === '$-18420', JSON.stringify(extractQuantity('minus eighteen thousand four hundred and twenty dollars', ctx.lexicon)));
check('decimal amount parses point-nine billion correctly', extractQuantity('ninety point nine billion dollars', ctx.lexicon)?.value === '$90.9B', JSON.stringify(extractQuantity('ninety point nine billion dollars', ctx.lexicon)));

const pronounStatSrt = parseSrt([
  'A strange man in a gray coat steps into the room.',
  'Above his head, ninety-one billion dollars.'
].map((t, i) => `${i + 1}\n${stamp(i * 3)} --> ${stamp(i * 3 + 2.8)}\n${t}`).join('\n\n') + '\n');
const pronounStatEpisode = directStory({ cues: pronounStatSrt, ...ctx });
check('pronoun-linked net-worth callout follows the recently introduced rival', pronounStatEpisode.shots.some(s => (s.overlays || []).some(o => o.type === 'stat' && o.actor === 'rival' && o.value === '$91B')), JSON.stringify(pronounStatEpisode.shots.map(s => ({ actors:s.actors.map(a => a.id), overlays:s.overlays || [] }))));

const hospitalSrt = parseSrt([
  'At the hospital, the family waits in the corridor.',
  'Her mom has been in the hospital for months.',
  'Her dad arrives to visit her.'
].map((t, i) => `${i + 1}\n${stamp(i * 3)} --> ${stamp(i * 3 + 2.8)}\n${t}`).join('\n\n') + '\n');
const hospitalEpisode = directStory({ cues: hospitalSrt, ...ctx });
const hospitalStaging = hospitalEpisode.shots.filter(s => s.set === 'hospitalCorridor').flatMap(s => {
  const set = registry.sets[s.set];
  return s.actors.filter(a => a.id !== 'hero').map(a => {
    const p = typeof a.pos === 'string' ? set.marks[a.pos.split('+')[0]] : a.pos;
    const overlaps = Object.entries(set.furniture || {}).filter(([,f]) =>
      Math.abs(p[0]-f.center[0]) < f.halfExtents[0] + 0.08 &&
      Math.abs(p[2]-f.center[2]) < f.halfExtents[2] + 0.08).map(([id]) => id);
    return { actor:a.id, pos:a.pos, overlaps };
  });
});
check('hospital support cast is never spawned inside a bed/furniture footprint', hospitalStaging.length > 0 && hospitalStaging.every(x => x.overlaps.length === 0), JSON.stringify(hospitalStaging));



const expandedWorldRoutes = [
  { arrival: 'Then they arrive at the aquarium.', follow: 'Maya watches the fish glide past the glass.', set: 'cine_aquarium' },
  { arrival: 'Then they arrive at the castle courtyard.', follow: 'The guards gather beside the stone gate.', set: 'cine_castleCourtyard' },
  { arrival: 'Then they arrive at the theme park.', follow: 'The Ferris wheel turns above the midway.', set: 'cine_themePark' },
  { arrival: 'Then they arrive at the harbor.', follow: 'Boats are moored beside the pier.', set: 'cine_harbor' },
  { arrival: 'Then they arrive at the greenhouse.', follow: 'Tropical plants fill the glasshouse.', set: 'cine_greenhouse' },
  { arrival: 'Then they arrive at the red-rock canyon.', follow: 'A river winds through the cliffs.', set: 'cine_redRockCanyon' },
];
for (const route of expandedWorldRoutes) {
  const cues = parseSrt([
    'The story begins.',
    route.arrival,
    route.follow,
  ].map((t, i) => `${i + 1}\\n${stamp(i * 3)} --> ${stamp(i * 3 + 2.8)}\\n${t}`).join('\\n\\n') + '\\n');
  const episode = directStory({ cues, ...ctx });
  check(`director selects ${route.set} from an explicit story arrival`, episode.shots[1]?.set === route.set, episode.shots.map(x => x.set).join(' → '));
  check(`director keeps ${route.set} across the follow-up action`, episode.shots[2]?.set === route.set, episode.shots.map(x => x.set).join(' → '));
}

check('uses >= 5 distinct environments on generic engine fixture', a.report.uniqueSets.length >= 5, a.report.uniqueSets.join());
check('no two adjacent shots share the same shot size inside a scene', a.shots.every((s, i) => i === 0 || s.set !== a.shots[i - 1].set || s.camera.shot !== a.shots[i - 1].camera.shot));
check('multi-actor staging exists (not single-actor only)', a.shots.some(s => s.actors.length > 1));
check('xclose never more often than 1 in 8 shots', (a.report.shotSizes.xclose || 0) <= Math.ceil(a.shots.length / 8));

// second genre, no code change: space/lab story
const srt2 = parseSrt(`1\n00:00:00,000 --> 00:00:03,000\nThe scientist stepped into the laboratory.\n\n2\n00:00:03,100 --> 00:00:06,000\nShe was terrified of what the experiment would show.\n\n3\n00:00:06,100 --> 00:00:09,500\nThen the spaceship launched, and the crowd gasped.\n`);
const c = directStory({ cues: srt2, ...ctx });
check('genre reuse: laboratory + spaceship selected from text', c.report.uniqueSets.includes('laboratory') && (c.report.uniqueSets.includes('spaceship') || c.report.uniqueSets.includes('spaceStation')), c.report.uniqueSets.join());
check('genre reuse: supporting cast detected (scientist)', c.shots.some(s => s.actors.some(x => x.id === 'scientist')));
const stopSrt = parseSrt(`1\n00:00:00,000 --> 00:00:03,000\nWhat if you could stop time?\n\n2\n00:00:03,200 --> 00:00:06,550\nIn one second, the entire city freezes.\n\n3\n00:00:07,200 --> 00:00:08,250\nCars halt.\n\n4\n00:00:08,750 --> 00:00:10,800\nPeople stand perfectly still.\n\n5\n00:00:11,750 --> 00:00:16,550\nRain hangs in the air, every drop suspended like glass.\n\n6\n00:00:17,450 --> 00:00:19,100\nBut you can still move.\n\n7\n00:00:19,800 --> 00:00:24,350\nYou step into the silent street, walk between frozen strangers,\n\n8\n00:00:24,750 --> 00:00:27,500\nand reach out to touch a falling drop.\n\n9\n00:00:27,950 --> 00:00:29,800\nFor a moment, the whole world belongs to you.\n\n10\n00:00:30,000 --> 00:00:32,350\nThen you hear a sound behind you.\n\n11\n00:00:33,400 --> 00:00:37,950\nTime is starting again.\n`);
const stop = directStory({ cues: stopSrt, ...ctx });
check('stop-time story stays in a single city environment', stop.shots.every(s => s.set === 'city'));
check('freeze/resume markers are globally aligned across cuts', stop.shots.every(s => s.fx?.freezeAtGlobal !== undefined && s.fx?.resumeAtGlobal !== undefined) && stop.report.specialSequence?.type === 'coordinated-time-stop');
check('wide coverage includes a moving pedestrian crowd', stop.shots.some(s => s.crowd?.activity === 'walk' && s.crowd.count >= 40));
check('hero has word-timed walk, reach and turn actions', stop.shots.some(s => s.actors[0].path?.length >= 2) && stop.shots.some(s => s.actors[0].poses?.some(p => p.pose === 'reach')) && stop.shots.some(s => s.actors[0].path?.some(p => p.rot === 145)));
check('rain and a tangible three-dimensional droplet are authored', stop.shots.some(s => s.fx?.particles === 'rain') && stop.shots.some(s => s.props?.some(p => p.type === 'ball' && p.color === '#b9d9f0')));
check('cinematic camera moves vary deliberately through the sequence', new Set(stop.shots.map(s => s.camera.move)).size >= 4);

const bad = (() => { try { directStory({ cues: [], ...ctx }); return false; } catch { return true; } })();
check('empty input rejected', bad);
console.log(failed ? `\n${failed} story-director check(s) FAILED` : '\nstory-director self-test: all checks passed');
process.exit(failed ? 1 : 0);
