// Engine self-tests: tiny canned scenes that check each effect keeps its promise. They run in the
// same code path as rendering (evalShot), so a broken effect fails here before any video uses it.
//   node tools/qa.cjs selftest      (also: npm test)
import * as THREE from 'three';
import { at, blendStates, evalActor, withReach } from '../engine/actor';
import { CAST } from '../cast';
import { place } from './resolve';
import { resolvePose, idleOffset, talkOffset, POSES, FACES } from '../engine/rig';
import { SETS } from '../sets';
import { rng } from '../sets/kit';
import type { Episode, Shot3D, Timing, Vec3 } from '../types';
import { auditEpisode } from './audit';
import { evalShot, flowInfo, type ShotCtx } from './scene';
import { directCameraPlacement, directActorPerformance, inferNarrativeMood } from './director';

export type TestResult = { name: string; pass: boolean; detail: string };

const cast = CAST;
const M = SETS.void.marks;
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const ctx = (shot: Shot3D, dur = 3, start = 0): ShotCtx => ({ shot, dur, start });

function test(name: string, fn: () => string | true): TestResult {
  try {
    const r = fn();
    return r === true ? { name, pass: true, detail: 'ok' } : { name, pass: false, detail: r };
  } catch (e) {
    return { name, pass: false, detail: 'threw: ' + String((e as Error).message || e) };
  }
}

export function runSelfTests(): TestResult[] {
  const out: TestResult[] = [];

  out.push(test('negative named-mark offsets resolve without an explicit plus sign', () => {
    const p = place('bedB-0.95,0,0.0', 'hospitalCorridor');
    return Math.abs(p[0]-1.0)<1e-9 && Math.abs(p[1])<1e-9 && Math.abs(p[2]-3.0)<1e-9
      ? true : `negative offset resolved to [${p.join(',')}] instead of [1,0,3]`;
  }));

  out.push(test('time stop pauses the background, exempts hero, and resumes world time', () => {
    const shot: Shot3D = {
      set: 'city',
      fx: { freeze: 1, resumeAt: 2 },
      actors: [
        { id: 'hero', pos: [0, 0.15, -8], path: [{ t: 0, pos: [0, 0.15, -8] }, { t: 3, pos: [3, 0.15, -8], gait: 'walk' }] },
        { id: 'bestie', pos: [0, 0.15, -7], path: [{ t: 0, pos: [0, 0.15, -7] }, { t: 3, pos: [0, 0.15, -4], gait: 'walk' }] },
      ],
      camera: { shot: 'wide', target: ['hero', 'bestie'], move: 'static' },
    };
    const a = evalShot(ctx(shot), 1.2, cast);
    const b = evalShot(ctx(shot), 1.8, cast);
    const c = evalShot(ctx(shot), 2.25, cast);
    const distance = (x: Vec3, y: Vec3) => Math.hypot(x[0]-y[0], x[1]-y[1], x[2]-y[2]);
    if (!a.frozen || !b.frozen || c.frozen) return 'freeze/resume flags are incorrect';
    if (distance(a.byId.bestie.pos, b.byId.bestie.pos) > 0.001) return 'background actor moved during the pause';
    if (distance(a.byId.hero.pos, b.byId.hero.pos) < 0.05) return 'hero was incorrectly frozen with the world';
    if (distance(b.byId.bestie.pos, c.byId.bestie.pos) < 0.05) return 'background actor did not resume';
    if (!(Math.abs(a.worldClock-b.worldClock) < 0.001 && c.worldClock > b.worldClock)) return 'world clock did not stop and resume';
    return true;
  }));

  out.push(test('swap trades both positions', () => {
    const shot: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'hero', pos: 'left' }, { id: 'bestie', pos: 'right' }], fx: { swap: { t: 1, ids: ['hero', 'bestie'] } } };
    const before = evalShot(ctx(shot), 0.9, cast), after = evalShot(ctx(shot), 1.05, cast);
    if (dist(before.byId.hero.pos, M.left) > 0.01) return 'hero moved before the swap';
    if (dist(after.byId.hero.pos, M.right) > 0.01) return `hero is ${dist(after.byId.hero.pos, M.right).toFixed(2)} m from bestie's old spot after the swap`;
    if (dist(after.byId.bestie.pos, M.left) > 0.01) return `bestie is ${dist(after.byId.bestie.pos, M.left).toFixed(2)} m from hero's old spot after the swap`;
    return true;
  }));

  out.push(test('swap: ids[0] is the swapper (blinks) regardless of actor order', () => {
    const shot: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'bestie', pos: 'right' }, { id: 'hero', pos: 'left' }], fx: { swap: { t: 1.5, ids: ['hero', 'bestie'] } } };
    const s = evalShot(ctx(shot), 1.5 - 0.38, cast);
    if (s.byId.hero.face.eyes > 0.3) return `hero's eyes are ${s.byId.hero.face.eyes.toFixed(2)} open during the blink`;
    if (s.byId.bestie.face.eyes < 0.5) return 'bestie blinked instead of hero';
    const after = evalShot(ctx(shot), 1.6, cast);
    if (dist(after.byId.hero.pos, M.right) > 0.01 || dist(after.byId.bestie.pos, M.left) > 0.01) return 'positions not traded with reversed actor order';
    return true;
  }));

  out.push(test('swap with keepPaths follows the paths', () => {
    const shot: Shot3D = {
      set: 'void', vo: 'x',
      actors: [
        { id: 'hero', pos: [-3, 0, 0], path: [{ t: 0, pos: [-3, 0, 0] }, { t: 1, pos: [-1, 0, 0], gait: 'glide' }, { t: 1.02, pos: [2, 0, 0], gait: 'glide' }] },
        { id: 'dad', pos: [2, 0, 0], path: [{ t: 0, pos: [2, 0, 0] }, { t: 1, pos: [2, 0, 0] }, { t: 1.02, pos: [-1, 0, 0], gait: 'glide' }] },
      ],
      fx: { swap: { t: 1.01, ids: ['hero', 'dad'], keepPaths: true } },
    };
    const s = evalShot(ctx(shot), 1.5, cast);
    if (dist(s.byId.hero.pos, [2, 0, 0]) > 0.05) return 'hero not at the path end';
    if (dist(s.byId.dad.pos, [-1, 0, 0]) > 0.05) return 'dad not at the path end';
    return true;
  }));

  out.push(test('prop follow rides under its actor and switches actor', () => {
    const shot: Shot3D = {
      set: 'void', vo: 'x',
      actors: [{ id: 'hero', pos: [-3, 0.1, 0], path: [{ t: 0, pos: [-3, 0.1, 0] }, { t: 2, pos: [1, 0.1, 0], gait: 'glide' }] }, { id: 'dad', pos: [3, 0.1, 0] }],
      props: [{ type: 'skateboard', follow: [{ t: 0, id: 'hero' }, { t: 2.5, id: 'dad' }] }],
    };
    const a = evalShot(ctx(shot), 1, cast), b = evalShot(ctx(shot), 2.6, cast);
    if (dist(a.props[0].pos as number[], a.byId.hero.pos) > 0.01) return 'board not under hero';
    if (dist(b.props[0].pos as number[], b.byId.dad.pos) > 0.01) return 'board did not switch to dad';
    return true;
  }));

  out.push(test('strafe keeps facing while moving', () => {
    const shot: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'dad', pos: [0, 0, 0], rot: -90, strafe: true, path: [{ t: 0, pos: [0, 0, 0] }, { t: 2, pos: [4, 0, 0], gait: 'glide' }] }] };
    const s = evalShot(ctx(shot), 1, cast);
    return Math.abs(s.byId.dad.rot - -90) < 0.5 ? true : `rot ${s.byId.dad.rot.toFixed(1)} instead of -90`;
  }));

  out.push(test('a carried actor keeps its keyed pose while moving', () => {
    const shot: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'hero', pos: [0, 0, 0], pose: 'crouch', path: [{ t: 0, pos: [0, 0, 0] }, { t: 2, pos: [0, 4, 0], gait: 'carried' }] }] };
    const s = evalShot(ctx(shot), 1, cast).byId.hero;
    const want = resolvePose('crouch').hipY;
    return Math.abs(s.pose.hipY - want) < 0.05 && s.pos[1] > 0.5 && s.pos[1] < 3.5 ? true : `hipY ${s.pose.hipY.toFixed(2)} (want ${want}), y ${s.pos[1].toFixed(2)}`;
  }));

  out.push(test('talking fades in and out (no pose pop)', () => {
    const shot: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'hero', pos: 'center', talk: [[1, 2]] }] };
    let worst = 0;
    for (let f = 20; f < 70; f++) {
      const a = evalShot(ctx(shot), f / 30, cast).byId.hero, b = evalShot(ctx(shot), (f + 1) / 30, cast).byId.hero;
      for (const j of ['head', 'armR'] as const) for (let k = 0; k < 3; k++) worst = Math.max(worst, Math.abs(a.pose[j][k] - b.pose[j][k]));
    }
    return worst < 8 ? true : `pose changes ${worst.toFixed(1)}° in one frame around the talk boundaries`;
  }));

  out.push(test('idle motion is continuous across shot boundaries', () => {
    const spec = { id: 'hero', pos: 'center', pose: 'relaxed' } as const;
    const A: Shot3D = { set: 'void', vo: 'x', actors: [spec], camera: { pos: [0, 1.5, 5], look: [0, 1, 0] } };
    const B: Shot3D = { set: 'void', vo: 'y', actors: [spec], camera: { pos: [0.1, 1.5, 5], look: [0, 1, 0] } };
    const a = evalShot(ctx(A, 3, 10), 3 - 1 / 30, cast).byId.hero, b = evalShot(ctx(B, 3, 13), 0, cast, ctx(A, 3, 10)).byId.hero;
    let worst = 0;
    for (const j of ['spine', 'head', 'armL', 'armR'] as const) for (let k = 0; k < 3; k++) worst = Math.max(worst, Math.abs(a.pose[j][k] - b.pose[j][k]));
    return worst < 3 ? true : `pose jumps ${worst.toFixed(1)}° across the boundary`;
  }));

  out.push(test('near-identical framing in the same set flows (no snap)', () => {
    const A: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'hero', pos: 'center' }], camera: { pos: [0, 1.5, 5], look: [0, 1, 0] } };
    const B: Shot3D = { set: 'void', vo: 'y', actors: [{ id: 'hero', pos: 'center' }], camera: { pos: [0.3, 1.55, 4.8], look: [0.05, 1, 0] } };
    const ca = ctx(A, 3, 0), cb = ctx(B, 3, 3);
    const fl = flowInfo(ca, cb, cast);
    if (!fl.on) return `not detected as a jump cut (${fl.reason})`;
    const endA = evalShot(ca, 3, cast).cam, startB = evalShot(cb, 0, cast, ca).cam;
    const gap = endA.pos.distanceTo(startB.pos) + endA.look.distanceTo(startB.look);
    if (gap > 0.01) return `camera still jumps ${gap.toFixed(3)} m at the boundary`;
    let worst = 0, worstFrame = 0;
    for (let f = 0; f < 40; f++) {
      const from = evalShot(cb, f / 30, cast, ca).cam.pos;
      const to = evalShot(cb, (f + 1) / 30, cast, ca).cam.pos;
      const delta = from.distanceTo(to);
      if (delta > worst) { worst = delta; worstFrame = f; }
    }
    return worst < 0.05 ? true : `camera moves ${worst.toFixed(3)} m in one frame during the flow at frame ${worstFrame}`;
  }));

  out.push(test('a real angle change stays a cut', () => {
    const A: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'hero', pos: 'center' }], camera: { pos: [0, 1.5, 5], look: [0, 1, 0] } };
    const B: Shot3D = { set: 'void', vo: 'y', actors: [{ id: 'hero', pos: 'center' }], camera: { pos: [4, 1.5, 2], look: [0, 1.4, 0] } };
    const fl = flowInfo(ctx(A, 3, 0), ctx(B, 3, 3), cast);
    return fl.on ? `flowed although the angle changed ${fl.angle}°` : true;
  }));

  out.push(test('supported actor hips align with modeled sofa seat height', () => {
    const st = evalActor({ id:'hero', pos:[0,0,0], pose:'sit', support:{ furnitureId:'sofa', kind:'sofa', seatHeight:0.58 } }, cast.hero, 0, 17);
    const hipY = at(st.bones.hips).y;
    return Math.abs(hipY - 0.58) < 0.01 ? true : `hip height ${hipY.toFixed(3)} m instead of 0.580 m`;
  }));

  out.push(test('supported character feet stay close to the floor on the low sofa', () => {
    const st = evalActor({ id:'hero', pos:[0,0,0], pose:'sit', support:{ furnitureId:'sofa', kind:'sofa', seatHeight:0.58 } }, cast.hero, 0.5, 18);
    const lowest = Math.min(at(st.bones.footL).y, at(st.bones.footR).y) - 0.045 * st.scale;
    return lowest >= -0.02 && lowest <= 0.22 ? true : `seated feet bottom is ${lowest.toFixed(3)} m; expected near-floor dangling feet 0.00–0.22 m`;
  }));

  out.push(test('seat-aware knee IK keeps tall and short actors grounded without moving their hips', () => {
    for (const seatHeight of [0.50, 0.58, 0.62]) {
      const tall = evalActor({ id:'hero', pos:[0,0,0], pose:'sit', support:{ furnitureId:'seat', kind:'chair', seatHeight } }, { ...cast.hero, height:1.18 }, 0.4, 181);
      const child = evalActor({ id:'kid', pos:[0,0,0], pose:'sit', support:{ furnitureId:'seat', kind:'chair', seatHeight } }, { ...cast.hero, height:0.82 }, 0.4, 182);
      for (const [label, st] of [['tall', tall], ['short', child]] as const) {
        const sole = Math.min(at(st.bones.footL).y, at(st.bones.footR).y) - 0.045 * st.scale;
        const hip = at(st.bones.hips).y;
        if (sole < -0.018 || sole > (label === 'tall' ? 0.08 : 0.28)) return `${label} actor at ${seatHeight.toFixed(2)} m seat has sole at ${sole.toFixed(3)} m`;
        if (Math.abs(hip - seatHeight) > 0.01) return `${label} actor hip moved from seat surface (${hip.toFixed(3)} vs ${seatHeight.toFixed(3)} m)`;
      }
    }
    return true;
  }));

  out.push(test('seated-to-standing exit is smooth, monotonic and deterministic', () => {
    const spec = { id:'hero', pos:[0,0,0] as [number,number,number], pose:'sit' as const, support:{ furnitureId:'chair', kind:'chair' as const, seatHeight:0.50, exit:[0.9,0,0] as [number,number,number], releaseAt:1, releaseDuration:0.8 } };
    const times=[0.8,1.0,1.1,1.2,1.4,1.6,1.8,2.0];
    let previous=-0.001;
    for (const time of times) {
      const a=evalActor(spec,cast.hero,time,44);
      const b=evalActor(spec,cast.hero,time,44);
      if (Math.abs(a.pos[0]-b.pos[0])>1e-9 || Math.abs(a.pose.hipY-b.pose.hipY)>1e-9) return `same time/seed produced different poses at ${time.toFixed(2)} s`;
      const progress=a.pos[0];
      if (progress+0.002<previous) return `exit reversed at ${time.toFixed(2)} s`;
      if (progress < -0.002 || progress > 0.902) return `exit overshot at ${time.toFixed(2)} s (${progress.toFixed(3)} m)`;
      if (a.moving) return `scripted exit invented gait at ${time.toFixed(2)} s`;
      previous=progress;
    }
    const end=evalActor(spec,cast.hero,2.0,44);
    if (end.supportActive || Math.abs(end.pos[0]-0.9)>0.002 || Math.abs(end.pose.hipY)>0.01) return 'stand-up did not finish at the clear standing mark';
    const lowest=Math.min(at(end.bones.footL).y,at(end.bones.footR).y)-0.045*end.scale;
    return lowest >= end.pos[1]-0.003 ? true : `standing feet penetrate the floor by ${(end.pos[1]-lowest).toFixed(3)} m`;
  }));

  out.push(test('idle and speech layers never invent arm gestures', () => {
    const base = resolvePose('relaxed');
    const idle = idleOffset(base, 4.2, 19, 0.07);
    const speech = talkOffset(base, 5.1, 19);
    const stable = (a:number[],b:number[]) => a.every((v,i)=>Math.abs(v-b[i]) < 1e-9);
    if (!stable(idle.armL,base.armL) || !stable(idle.armR,base.armR)) return 'idle layer changed authored arm pose';
    if (!stable(speech.armL,base.armL) || !stable(speech.armR,base.armR)) return 'speech layer changed authored arm pose';
    return true;
  }));

  out.push(test('supported child aligns to the hospital mattress surface', () => {
    const st = evalActor({ id:'girl', pos:[0,0,0], pose:'sit', support:{furnitureId:'bedB',kind:'bed',seatHeight:0.52} }, cast.kid, 0.8, 32);
    const hipY = at(st.bones.hips).y;
    return Math.abs(hipY-0.52) < 0.01 ? true : `patient hips are ${hipY.toFixed(3)} m instead of mattress height 0.520 m`;
  }));

  out.push(test('expressive pose keys keep a supported actor seated', () => {
    const st = evalActor({ id:'hero', pos:[0,0,0], pose:'sit', poses:[{t:0.5,pose:'wave',blend:0.4}], support:{ furnitureId:'chair', kind:'chair', seatHeight:0.50 } }, cast.hero, 1.2, 21);
    const hipY = at(st.bones.hips).y;
    const rest = resolvePose('sit');
    if (Math.abs(hipY - 0.50) > 0.01) return `hips drifted to ${hipY.toFixed(3)} m while waving`;
    // The seat IK (solveSeatedFeet) legitimately adjusts knee flexion so the soles meet the floor, so the invariant is:
    // the wave key leaves the legs identical to the plain seated actor, and the hip direction stays the authored seated one.
    const seatedBase = evalActor({ id:'hero', pos:[0,0,0], pose:'sit', support:{ furnitureId:'chair', kind:'chair', seatHeight:0.50 } }, cast.hero, 1.2, 21).pose;
    if (Math.abs(st.pose.legL[0] - rest.legL[0]) > 0.01 || Math.abs(st.pose.legL[2] - seatedBase.legL[2]) > 0.01 || Math.abs(st.pose.legR[2] - seatedBase.legR[2]) > 0.01) return 'leg pose changed during seated wave';
    if (Math.abs(st.pose.legR[2] - rest.legR[2]) > 55.01) return 'seated knee IK left its allowed range';
    return true;
  }));

  out.push(test('supported actor cannot drift or run a gait while a seat anchor is active', () => {
    const st = evalActor({ id:'hero', pos:[0,0,0], path:[{t:0.5,pos:[2,0,1]},{t:2.0,pos:[3,0,2]}], pose:'sit', support:{furnitureId:'chair',kind:'chair',seatHeight:0.50} }, cast.hero, 1.2, 28);
    if (st.moving) return 'supported actor still reports locomotion while seated';
    if (Math.hypot(st.pos[0], st.pos[2]) > 0.01) return `supported actor drifted to (${st.pos[0].toFixed(2)}, ${st.pos[2].toFixed(2)})`;
    const rest = resolvePose('sit');
    const seatedBase = evalActor({ id:'hero', pos:[0,0,0], pose:'sit', support:{furnitureId:'chair',kind:'chair',seatHeight:0.50} }, cast.hero, 1.2, 28).pose;
    if (Math.abs(st.pose.legL[0]-rest.legL[0]) > 0.01 || Math.abs(st.pose.legL[2]-seatedBase.legL[2]) > 0.01 || Math.abs(st.pose.legR[2]-seatedBase.legR[2]) > 0.01) return 'seat legs were overridden by locomotion';
    if (Math.abs(st.pose.legR[2]-rest.legR[2]) > 55.01) return 'seated knee IK left its allowed range';
    return true;
  }));

  out.push(test('standing up moves clear of the seat with a grounded finish', () => {
    const st = evalActor({ id:'hero', pos:[0,0,0], pose:'sit', support:{ furnitureId:'chair', kind:'chair', seatHeight:0.50, exit:[0,0,-0.78], releaseAt:1, releaseDuration:0.8 } }, cast.hero, 2, 23);
    if (st.supportActive) return 'support stayed active after the stand-up transition';
    if (Math.abs(st.pos[2] + 0.78) > 0.01) return `actor did not step to the clear exit position (z=${st.pos[2].toFixed(2)})`;
    if (Math.abs(st.pose.hipY) > 0.01) return `actor did not reach standing pelvis (hipY=${st.pose.hipY.toFixed(2)})`;
    const sole = Math.min(at(st.bones.footL).y, at(st.bones.footR).y) - 0.045 * st.scale;
    return sole >= st.pos[1] - 0.003 ? true : `standing sole is ${(st.pos[1]-sole).toFixed(3)} m below ground`;
  }));

  out.push(test('rotated diner chair stand-up exits into the clear aisle, not through the table', () => {
    const st = evalActor({ id:'hero', pos:[1.05,0,2.42], rot:180, pose:'sit', support:{ furnitureId:'dinerChairNorth', kind:'chair', seatHeight:0.50, exit:[-0.90,0,0.08], releaseAt:1, releaseDuration:0.8 } }, cast.hero, 2, 39);
    if (st.supportActive) return 'seat support is still active after the stand-up duration';
    // The table occupies x=[0.375,1.725], z=[1.26,2.14]. The right-side exit must be outside it.
    if (st.pos[0] <= 1.80) return `stand-up exit x=${st.pos[0].toFixed(2)} remains inside the table-side obstruction`;
    if (Math.abs(st.pos[2] - 2.34) > 0.03) return `unexpected exit z=${st.pos[2].toFixed(2)}`;
    return true;
  }));

  out.push(test('blended poses keep grounded shoe soles above the floor', () => {
    const standing = evalActor({ id: 'hero', pos: [0, 0, 0], pose: 'stand' }, cast.hero, 0, 7);
    const seated = evalActor({ id: 'hero', pos: [1, 0, 0], pose: 'sitFloor' }, cast.hero, 1, 8);
    const mixed = blendStates(standing, seated, 0.5);
    const lowestSole = Math.min(at(mixed.bones.footL).y, at(mixed.bones.footR).y) - 0.045 * mixed.scale;
    // The floor is the blended ground height; pos[1] also contains the grounding lift itself.
    if (lowestSole < mixed.groundY - 0.002) return `blended sole is ${(mixed.groundY - lowestSole).toFixed(3)} m below the floor`;
    return lowestSole <= mixed.groundY + 0.01 ? true : `blended sole floats ${(lowestSole - mixed.groundY).toFixed(3)} m above the floor`;
  }));

  out.push(test('IK puts the hand at the mouth', () => {
    const pose = withReach(resolvePose({ reachR: { to: 'mouth' } }));
    const s = evalActor({ id: 'hero', pos: [0, 0, 0], pose }, cast.hero, 0, 1);
    const target = at(s.bones.head, 0, -0.165, 0.212 + 0.075);
    const d = at(s.bones.handR).distanceTo(target);
    return d < 0.04 ? true : `wrist is ${d.toFixed(3)} m from the mouth target`;
  }));

  out.push(test('static overlapping actors are auto-separated by the staging director (V4 behaviour)', () => {
    const shot: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'hero', pos: 'center' }, { id: 'bestie', pos: 'center+0.1,0,0' }], camera: { shot: 'full', target: 'hero' } };
    const sc = evalShot(ctx(shot, 2), 0.5, cast);
    const d = Math.hypot(sc.states[0].pos[0] - sc.states[1].pos[0], sc.states[0].pos[2] - sc.states[1].pos[2]);
    return d >= 0.45 ? true : `actors still only ${d.toFixed(2)} m apart after staging`;
  }));

  out.push(test('audit flags two authored paths that collide (staging never rewrites paths)', () => {
    const ep: Episode = { slug: 't', title: 't', voice: { id: 'x' }, shots: [{ set: 'void', vo: 'x', actors: [
      { id: 'hero', pos: [-2, 0, 0], path: [{ t: 0, pos: [-2, 0, 0] }, { t: 2, pos: [0, 0, 0] }] },
      { id: 'bestie', pos: [2, 0, 0], path: [{ t: 0, pos: [2, 0, 0] }, { t: 2, pos: [0.1, 0, 0] }] }], camera: { shot: 'full', target: 'hero' } }] };
    const tm: Timing = { fps: 60, total: 2, shots: [{ start: 0, dur: 2, section: 0 }], sections: [] };
    return auditEpisode(ep, tm).findings.some(f => f.check === 'overlap') ? true : 'colliding paths not reported';
  }));

  out.push(test('audit flags a forced jump cut', () => {
    const A: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'hero', pos: 'center' }], camera: { pos: [0, 1.5, 5], look: [0, 1, 0] } };
    const B: Shot3D = { set: 'void', vo: 'y', cut: 'cut', actors: [{ id: 'hero', pos: 'center' }], camera: { pos: [0.2, 1.5, 5], look: [0, 1, 0] } };
    const ep: Episode = { slug: 't', title: 't', voice: { id: 'x' }, shots: [A, B] };
    const tm: Timing = { fps: 60, total: 4, shots: [{ start: 0, dur: 2, section: 0 }, { start: 2, dur: 2, section: 0 }], sections: [] };
    return auditEpisode(ep, tm).findings.some(f => f.check === 'jumpcut') ? true : 'jump cut not reported';
  }));

  out.push(test('cinematic director moves a blocked camera lens out of furniture and sight-line geometry', () => {
    const def = { ...SETS.void, cameraBlockers: [{ id:'test-sofa', center:[0,1.2,3] as [number,number,number], halfExtents:[0.9,0.9,0.7] as [number,number,number], padding:0.15 }] };
    const base = { pos:new THREE.Vector3(0,1.2,3), look:new THREE.Vector3(0,1,0), fov:32, roll:0 };
    const result = directCameraPlacement(base, def);
    if (!result.adjusted) return 'director did not react to camera inside blocker';
    if (result.unresolved) return `director could not clear blocker: ${result.unresolved}`;
    const inside = Math.abs(result.cam.pos.x) < 1.25 && Math.abs(result.cam.pos.y-1.2) < 1.25 && Math.abs(result.cam.pos.z-3) < 1.05;
    return !inside ? true : 'corrected camera remains inside registered furniture volume';
  }));

  out.push(test('camera safety correction follows a blocked lens path without a frame snap', () => {
    const key = '__camera_smoothing_regression__';
    const original = SETS[key];
    SETS[key] = {
      ...SETS.void,
      cameraBlockers: [{
        id: 'regression-box',
        center: [0, 1.5, 3],
        halfExtents: [0.55, 0.85, 0.55],
        padding: 0.12,
      }],
    };
    try {
      const shot: Shot3D = {
        set: key,
        vo: 'The camera tracks around the obstacle.',
        actors: [{ id: 'hero', pos: 'center' }],
        camera: { path: [
          { t: 0, pos: [-2, 1.5, 3], look: [0, 1, 0] },
          { t: 3, pos: [2, 1.5, 3], look: [0, 1, 0] },
        ] },
      };
      const forwardShot = shot;
      const forward: [number, number, number][] = [];
      let previous: ReturnType<typeof evalShot> | undefined;
      let worst = 0, worstFrame = 0, worstDelta = 0, worstScale = 0;
      let worstPrevious: [number, number, number] = [0, 0, 0], worstCurrent: [number, number, number] = [0, 0, 0];
      let worstPreviousCorrection = 0, worstCurrentCorrection = 0;
      for (let frame = 0; frame <= 180; frame++) {
        const state = evalShot(ctx(forwardShot, 3), frame / 60, cast);
        if (state.cameraBlocker) return `interpolated camera path remains blocked at t=${(frame / 60).toFixed(3)}s: ${state.cameraBlocker}; correction=${state.cameraCorrection.toFixed(3)}m; lens=[${state.cam.pos.toArray().map(v => v.toFixed(2)).join(',')}]`;
        forward.push(state.cam.pos.toArray() as [number, number, number]);
        if (previous) {
          const scale = Math.max(0.5, previous.cam.pos.distanceTo(previous.cam.look));
          const delta = state.cam.pos.distanceTo(previous.cam.pos);
          const ratio = delta / scale;
          if (ratio > worst) {
            worst = ratio; worstFrame = frame; worstDelta = delta; worstScale = scale;
            worstPrevious = previous.cam.pos.toArray() as [number, number, number];
            worstCurrent = state.cam.pos.toArray() as [number, number, number];
            worstPreviousCorrection = previous.cameraCorrection; worstCurrentCorrection = state.cameraCorrection;
          }
        }
        previous = state;
      }
      // Remotion may render frames out of order on a cloud worker. A fresh shot object must
      // produce the same camera path even when the first request is the final frame.
      const reverseShot: Shot3D = { ...shot, actors: shot.actors?.map(actor => ({ ...actor })) };
      for (let frame = 180; frame >= 0; frame--) {
        const state = evalShot(ctx(reverseShot, 3), frame / 60, cast);
        const expected = forward[frame];
        const actual = state.cam.pos.toArray();
        if (state.cameraBlocker) return `reverse-order render found a camera blocker at frame ${frame}: ${state.cameraBlocker}`;
        if (actual.some((value, axis) => Math.abs(value - expected[axis]) > 1e-5)) {
          return `out-of-order frame ${frame} changed the camera path: expected [${expected.join(',')}], got [${actual.join(',')}]`;
        }
      }
      return worst <= 0.12 ? true : `camera jumps ${(worst * 100).toFixed(1)}% at frame ${worstFrame} (t=${(worstFrame / 60).toFixed(3)}s): ${worstDelta.toFixed(3)}m / ${worstScale.toFixed(3)}m; prev=[${worstPrevious.map(v=>v.toFixed(2)).join(',')}]; now=[${worstCurrent.map(v=>v.toFixed(2)).join(',')}]; correction=${worstPreviousCorrection.toFixed(2)}->${worstCurrentCorrection.toFixed(2)}m`;
    } finally {
      if (original) SETS[key] = original;
      else delete SETS[key];
    }
  }));

  out.push(test('cinematic director only emits valid authored pose and face names for every acting role', () => {
    const roles = ['hero','merchant','parent','medical','patient-child','hospital-staff','bystander','customer'] as const;
    const lines = [
      'The emergency was frightening and the family was afraid.',
      'The nurse gently reassured the child and held her hand.',
      'The generator started and the lights came back on. Thank you.',
      'Everyone stared as the doors lifted and the crowd gasped.',
      'He checked the account balance and looked at his phone.',
      'The day continued as people waited quietly.',
    ];
    for (const role of roles) for (let i=0;i<lines.length;i++) {
      const out = directActorPerformance({id:`ep001-shot-${60+i}-${role}`,set:i===0?'hospitalCorridor':'neighborhoodRestaurant',vo:lines[i]},[{id:'test-actor',pos:[0,0,0],pose:'relaxed',acting:{role,mode:'auto'}}])[0];
      const poseNames = [out.pose,...(out.poses||[]).map(k=>k.pose)].filter((v): v is string => typeof v === 'string');
      const faceNames = [out.face,...(out.faces||[]).map(k=>k.face)].filter((v): v is string => typeof v === 'string');
      if (!out.face || !(out.faces||[]).length) return `${role} did not receive complete face acting keys`;
      if (poseNames.some(name=>!POSES[name])) return `${role} emitted invalid pose ${poseNames.find(name=>!POSES[name])}`;
      if (faceNames.some(name=>!FACES[name])) return `${role} emitted invalid face ${faceNames.find(name=>!FACES[name])}`;
    }
    return true;
  }));

  out.push(test('automatic director preserves authored body mechanics for path/held-prop actors', () => {
    const actor = { id:'hero', pos:[0,0,0] as [number,number,number], pose:'phone', poses:[{t:0.7,pose:'focus'}], hold:{R:'phone'}, path:[{t:0,pos:[0,0,0] as [number,number,number]},{t:2,pos:[2,0,0] as [number,number,number]}], acting:{role:'hero' as const,mode:'auto' as const} };
    const directed = directActorPerformance({id:'ep001-shot-050-phone',set:'street',vo:'He checked the phone and waited.'},[actor])[0];
    if (directed.pose !== actor.pose) return `body pose changed from ${actor.pose} to ${directed.pose}`;
    if (JSON.stringify(directed.poses) !== JSON.stringify(actor.poses)) return 'authored body pose keys were overwritten';
    if (!directed.faces?.length) return 'face-only direction was not retained for the held prop/path action';
    return true;
  }));

  out.push(test('automatic director preserves authored body and facial keyframes exactly', () => {
    const actor = {
      id:'hero', pos:[0,0,0] as [number,number,number], pose:'thinking', face:'worried',
      poses:[{t:0.42,pose:'reach',blend:0.3}], faces:[{t:0.58,face:'sad',blend:0.4}],
      acting:{role:'hero' as const,mode:'auto' as const},
    };
    const out = directActorPerformance({id:'ep001-shot-066-authored',set:'hospitalCorridor',vo:'The family waited in fear.'},[actor],3.1)[0];
    if (out.pose !== actor.pose) return `authored base pose changed from ${actor.pose} to ${out.pose}`;
    if (JSON.stringify(out.poses) !== JSON.stringify(actor.poses)) return 'authored body pose keys were replaced';
    if (out.face !== actor.face) return `authored base face changed from ${actor.face} to ${out.face}`;
    if (JSON.stringify(out.faces) !== JSON.stringify(actor.faces)) return 'authored facial keys were replaced';
    return true;
  }));

  out.push(test('automatic director cycles adjacent same-mood poses and respects shot duration', () => {
    const actor = { id:'owner', pos:[0,0,0] as [number,number,number], pose:'relaxed', acting:{role:'merchant' as const,mode:'auto' as const} };
    const vo = 'He welcomed the family with a warm smile and offered help.';
    const a = directActorPerformance({id:'ep001-shot-035-restaurant',set:'neighborhoodRestaurant',vo},[actor],2.0)[0];
    const b = directActorPerformance({id:'ep001-shot-036-restaurant',set:'neighborhoodRestaurant',vo},[actor],2.0)[0];
    const firstA = a.poses?.[0]?.pose || a.pose;
    const firstB = b.poses?.[0]?.pose || b.pose;
    if (firstA === firstB) return `adjacent same-mood shots repeat their opening pose ${String(firstA)}`;
    if ((a.poses||[]).some(k=>k.t>=2.0) || (b.poses||[]).some(k=>k.t>=2.0)) return 'director generated a pose key outside the shot duration';
    return true;
  }));

  out.push(test('narrative director assigns different non-random acting beats to repeated merchant shots', () => {
    const actor = { id:'owner', pos:[3,0,-2.6] as [number,number,number], pose:'wave', acting:{role:'merchant' as const, mode:'auto' as const} };
    const a = directActorPerformance({id:'ep001-shot-035-restaurant',set:'neighborhoodRestaurant',vo:'He welcomed me and offered a warm meal.'},[actor])[0];
    const b = directActorPerformance({id:'ep001-shot-036-restaurant',set:'neighborhoodRestaurant',vo:'He explained that everyone deserved to be treated fairly.'},[actor])[0];
    if (a.pose === b.pose && JSON.stringify(a.poses) === JSON.stringify(b.poses) && JSON.stringify(a.faces) === JSON.stringify(b.faces)) return 'adjacent merchant shots repeat an identical acting plan';
    return inferNarrativeMood('She smiled and said thank you.', 'hospitalCorridor') === 'hopeful' ? true : 'narrative mood did not detect hopeful beat';
  }));

  out.push(test('camera keeps its angle when its target turns (swap)', () => {
    const shot: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'hero', pos: 'left', rot: 90 }, { id: 'bestie', pos: 'right', rot: -90 }], fx: { swap: { t: 1, ids: ['hero', 'bestie'] } }, camera: { shot: 'wide', target: ['hero', 'bestie'], angle: -60 } };
    const a = evalShot(ctx(shot), 0.97, cast).cam, b = evalShot(ctx(shot), 1.03, cast).cam;
    const d = a.pos.distanceTo(b.pos);
    return d < 0.2 ? true : `camera jumps ${d.toFixed(2)} m at the swap`;
  }));

  out.push(test('characters ease into a run (no leg snap)', () => {
    const shot: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'hero', pos: [0, 0, 0], path: [{ t: 0.5, pos: [0, 0, 0] }, { t: 2.5, pos: [8, 0, 0], gait: 'run' }] }] };
    let worst = 0;
    for (let f = 10; f < 30; f++) {
      const a = evalShot(ctx(shot), f / 30, cast).byId.hero, b = evalShot(ctx(shot), (f + 1) / 30, cast).byId.hero;
      for (const j of ['legL', 'legR', 'armL', 'armR'] as const) for (let k = 0; k < 3; k++) worst = Math.max(worst, Math.abs(a.pose[j][k] - b.pose[j][k]));
    }
    return worst < 30 ? true : `a joint moves ${worst.toFixed(0)}° in one frame when the run starts`;
  }));

  out.push(test('set RNG stays in [0, 1) for negative seeds (no undefined colours)', () => {
    for (let seed = -40; seed < 40; seed++) {
      const r = rng(seed * 13 + 1);
      for (let k = 0; k < 5; k++) { const v = r(); if (!(v >= 0 && v < 1)) return `rng(${seed * 13 + 1}) gave ${v}`; }
    }
    return true;
  }));

  out.push(test('explicit camera move runs only inside moveAt (word cues)', () => {
    const shot: Shot3D = { set: 'void', vo: 'roll then blink', actors: [{ id: 'hero', pos: 'center' }], camera: { pos: [0, 1.5, 5], look: [0, 1, 0], to: { pos: [4, 1.5, 5], look: [4, 1, 0] }, moveAt: [0, '@blink'] } };
    const words = [['roll', 0.1], ['then', 0.5], ['blink', 1.0]] as [string, number][];
    const c = (t: number) => evalShot({ shot, dur: 3, start: 0, words }, t, cast).cam.pos.x;
    if (Math.abs(c(0)) > 0.01) return `starts at x=${c(0).toFixed(2)}`;
    if (Math.abs(c(1.0) - 4) > 0.01 || Math.abs(c(2.5) - 4) > 0.01) return `not settled at the cue: x=${c(1.0).toFixed(2)} / ${c(2.5).toFixed(2)}`;
    return c(0.5) > 0.5 && c(0.5) < 3.5 ? true : `mid-move x=${c(0.5).toFixed(2)}`;
  }));

  out.push(test('audit flags a character whose move happens off-screen', () => {
    const A: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'hero', pos: [-20, 0, 0], path: [{ t: 0, pos: [-20, 0, 0] }, { t: 3, pos: [0, 0, 0], gait: 'run' }] }], camera: { pos: [0, 1.5, 5], look: [0, 1, 0], fov: 30 } };
    const ep: Episode = { slug: 't', title: 't', voice: { id: 'x' }, shots: [A] };
    const tm: Timing = { fps: 60, total: 4, shots: [{ start: 0, dur: 4, section: 0 }], sections: [] };
    return auditEpisode(ep, tm).findings.some(f => f.msg.includes('moves off-screen')) ? true : 'off-screen move not reported';
  }));

  out.push(test('swapper blinks before the swap and keeps later face keys after it', () => {
    const shot: Shot3D = { set: 'void', vo: 'x', actors: [
      { id: 'hero', pos: 'left', face: 'smirk', faces: [{ t: 2, face: 'scared' }] },
      { id: 'bestie', pos: 'right' }], fx: { swap: { t: 1, ids: ['hero', 'bestie'] } } };
    const blink = evalShot(ctx(shot), 1 - 0.2 + 0.03, cast).byId.hero.face.eyes;
    if (blink > 0.3) return `no blink before the swap (eyes ${blink.toFixed(2)})`;
    const late = evalShot(ctx(shot), 2.6, cast).byId.hero.face;
    return late.brow > 0.5 ? true : `after the swap the face is not "scared" (brow ${late.brow.toFixed(2)})`;
  }));

  out.push(test('camera director keeps the lens outside every character head exclusion zone', () => {
    const shot: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'hero', pos: 'center' }], camera: { shot: 'close', target: 'hero', move: 'static' } };
    const initial = evalShot(ctx(shot), 0.5, cast);
    const hero = initial.byId.hero;
    const unsafe = {
      ...initial.cam,
      pos: hero.anchors.head.clone(),
      look: hero.anchors.head.clone().add(new THREE.Vector3(0, 0, 1)),
    };
    const corrected = directCameraPlacement(unsafe, initial.def, { hero }, { shot: 'close', target: 'hero' });
    const clearance = corrected.cam.pos.distanceTo(hero.anchors.head);
    return clearance >= 0.42 * hero.scale
      ? true
      : `camera remained ${clearance.toFixed(3)} m from hero head (required ${(0.42 * hero.scale).toFixed(3)} m); blocker=${corrected.unresolved || corrected.blocker || 'none'}`;
  }));

  out.push(test('a camera placed behind a room wall is pulled back inside', () => {
    const shot: Shot3D = { set: 'cafeteria', vo: 'x', actors: [{ id: 'hero', pos: 'aisle+0,0,-3.2', rot: 180 }], camera: { pos: [0, 1.5, -7], look: [0, 1.2, -2.8], fov: 40 } };
    const sc = evalShot(ctx(shot), 0.1, cast);
    const room = SETS.cafeteria.room!;
    if (sc.cam.pos.z < room.min[2]) return `camera still behind the back wall (z=${sc.cam.pos.z.toFixed(2)})`;
    return sc.camOut > 0 ? true : 'pull-in not reported';
  }));

  out.push(test('characters settle out of a run (no frozen mid-air stride)', () => {
    const shot: Shot3D = { set: 'void', vo: 'x', actors: [{ id: 'hero', pos: [8, 0, 0], path: [{ t: 0, pos: [8, 0, 0] }, { t: 2, pos: [0, 0, 0], gait: 'run' }] }] };
    let worst = 0;
    for (const t of [1.97, 2.0, 2.03, 2.1]) {
      const st = evalShot(ctx(shot), t, cast).byId.hero;
      const foot = Math.min(at(st.bones.footL).y, at(st.bones.footR).y) - 0.045 * st.scale;
      worst = Math.max(worst, foot - st.pos[1]);
    }
    return worst < 0.15 ? true : `feet ${worst.toFixed(2)} m off the floor as the run stops`;
  }));

  void THREE;
  return out;
}
