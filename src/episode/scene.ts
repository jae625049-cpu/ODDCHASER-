// Single source of truth for "what is where" in an episode shot at time t: actors (marks, word
// cues, swap power, continuity blending), camera (solver, shake, flow across near-identical cuts)
// and props. The renderer (ShotView), the scene audit, the self-tests and the review overlay all
// call evalShot, so what gets checked is exactly what gets drawn.
import * as THREE from 'three';
import { blendStates, evalActor, type ActorState } from '../engine/actor';
import { project, pxPerMetre, shake, type CamState } from '../engine/cam';
import { ease } from '../engine/rig';
import { SETS, type SetDef } from '../sets';
import type { ActorInShot, CastMember, PropSpec, Shot3D, Vec3 } from '../types';
import { solveCamera } from './camsolve';
import { cue, type Words } from './cue';
import { place, resolveActor } from './resolve';
import { directActorPerformance, directActorStaging, directCameraPlacement } from './director';
import { resolveCameraMove } from './camera-plan';

const W = 1920, H = 1080;

export type ShotCtx = { shot: Shot3D; dur: number; start: number; words?: Words };
export type SwapInfo = { t: number; ids: [string, string]; keepPaths?: boolean; pre: [ActorInShot, ActorInShot] };
export type FlowInfo = { on: boolean; camBlend: number; actorBlend: number; reason: string; screenShift?: number; angle?: number; scale?: number };
export type SceneState = {
  setKey: string;
  def: SetDef;
  palKey: string;
  actors: ActorInShot[];
  states: ActorState[];
  byId: Record<string, ActorState>;
  cam: CamState;
  swap?: SwapInfo;
  frozen: boolean;
  worldTime: number;
  worldClock: number;
  props: PropSpec[];
  flow?: FlowInfo;
  camOut: number; // metres camera was pulled in from room bounds
  cameraAdjusted: boolean;
  cameraCorrection: number; // metres moved by collision/framing director
  cameraBlocker?: string; // unresolved camera obstacle, if any
};

/** Stable per-character seed, so breathing/blinks don't jump when the same character is in the next shot. */
export function seedOf(id: string, dup = 0) {
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 100003;
  return (h % 997) * 0.37 + dup * 5.1;
}

type PreparedActors = { setKey: string; words?: Words; duration: number; actors: ActorInShot[] };

/**
 * Build speech windows from aligned word onsets. This synchronizes mouth activity to actual
 * word timing while leaving phoneme shapes to the existing facial rig. Long pauses remain silent.
 */
export function talkIntervalsFromWords(words: Words | undefined, duration: number): [number, number][] {
  const marks = (words || []).map(([, time]) => Number(time))
    .filter(time => Number.isFinite(time) && time >= 0 && time <= duration)
    .sort((a, b) => a - b);
  if (!marks.length) return [];
  const intervals: [number, number][] = [];
  for (let i = 0; i < marks.length; i++) {
    const start = Math.max(0, marks[i] - 0.025);
    const next = marks[i + 1];
    const gap = next === undefined ? Infinity : next - marks[i];
    const naturalEnd = next !== undefined && gap <= 0.42 ? next - 0.025 : marks[i] + (next === undefined ? 0.22 : 0.18);
    const end = Math.min(duration, Math.max(marks[i] + 0.11, naturalEnd));
    const prior = intervals[intervals.length - 1];
    if (prior && start <= prior[1] + 0.075) prior[1] = Math.max(prior[1], end);
    else intervals.push([start, end]);
  }
  return intervals.filter(([start, end]) => end > start);
}
const preparedActorCache = new WeakMap<Shot3D, PreparedActors>();

/** Resolve marks/cues, stage bodies and assign director acting once per shot, not once per frame. */
function prepareShotActors(shot: Shot3D, words: Words, setKey: string, duration: number): ActorInShot[] {
  const cached = preparedActorCache.get(shot);
  if (cached && cached.setKey === setKey && cached.words === words && cached.duration === duration) return cached.actors;
  let actors = (shot.actors || []).filter(a => !a.hidden).map(a => resolveActor({
    ...a,
    poses: a.poses?.map(k => ({ ...k, t: cue(k.t as number | string, words, 0) })),
    faces: a.faces?.map(k => ({ ...k, t: cue(k.t as number | string, words, 0) })),
    path: a.path?.map(w => ({ ...w, t: cue(w.t as number | string, words, 0) })),
  }, setKey));
  const speakerId = shot.speakerActor ||
    (shot.who && shot.who !== 'narrator' && actors.some(a => a.id === shot.who) ? shot.who : undefined);
  if (speakerId && words?.length) {
    const generatedTalk = talkIntervalsFromWords(words, duration);
    actors = actors.map(a => a.id === speakerId && !a.talk?.length ? { ...a, talk: generatedTalk } : a);
  }
  actors = directActorStaging(actors, SETS[setKey]).actors;
  actors = directActorPerformance(shot, actors, duration);
  preparedActorCache.set(shot, { setKey, words, duration, actors });
  return actors;
}

/** Resolve marks + word cues, then apply the swap power. Swapper = swap.ids[0]. */
export function resolveShotActors(shot: Shot3D, t: number, words: Words, setKey: string, duration = 3.0): { actors: ActorInShot[]; swap?: SwapInfo } {
  let actors = prepareShotActors(shot, words, setKey, duration);
  const sw = shot.fx?.swap;
  if (!sw) return { actors };
  const st = cue(sw.t, words, 0.5);
  const i0 = actors.findIndex(a => a.id === sw.ids[0]);
  const i1 = actors.findIndex(a => a.id === sw.ids[1]);
  if (i0 < 0 || i1 < 0) return { actors };
  const pre: [ActorInShot, ActorInShot] = [actors[i0], actors[i1]];
  const blink = (eyes: number) => ({ eyes, brow: -0.35, mouth: 0.35 });
  actors = actors.map((a, i) => {
    if (i === i0) {
      const faces = [...(a.faces || []), { t: st - 0.42, face: blink(0.05), blend: 0.04 }, { t: st - 0.31, face: blink(1), blend: 0.04 },
        { t: st - 0.2, face: blink(0.05), blend: 0.04 }, { t: st - 0.09, face: blink(1), blend: 0.04 }];
      return t >= st && !sw.keepPaths ? { ...a, faces, pos: pre[1].pos, rot: pre[1].rot, path: undefined } : { ...a, faces };
    }
    if (i === i1 && t >= st && !sw.keepPaths) return { ...a, pos: pre[0].pos, rot: pre[0].rot, path: undefined };
    return a;
  });
  return { actors, swap: { t: st, ids: sw.ids, keepPaths: sw.keepPaths, pre } };
}

/** Interpolate cameras by orbiting around a moving look point (never cuts through the subject). */
export function orbitBlend(a: CamState, b: CamState, k: number): CamState {
  const look = a.look.clone().lerp(b.look, k);
  const oa = a.pos.clone().sub(a.look), ob = b.pos.clone().sub(b.look);
  const ra = Math.max(1e-3, oa.length()), rb = Math.max(1e-3, ob.length());
  const ya = Math.atan2(oa.x, oa.z), yb = Math.atan2(ob.x, ob.z);
  let dy = yb - ya;
  while (dy > Math.PI) dy -= 2 * Math.PI;
  while (dy < -Math.PI) dy += 2 * Math.PI;
  const pa = Math.asin(THREE.MathUtils.clamp(oa.y / ra, -1, 1)), pb = Math.asin(THREE.MathUtils.clamp(ob.y / rb, -1, 1));
  const r = ra * Math.pow(rb / ra, k), yaw = ya + dy * k, pitch = pa + (pb - pa) * k;
  const pos = look.clone().add(new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(r));
  return { pos, look, fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k };
}

/** How different two framings look on screen: mean subject shift (fraction of width), view angle, scale ratio. */
export function framingDelta(a: CamState, b: CamState, points: THREE.Vector3[]) {
  const pts = points.length ? points : [a.look, b.look];
  let shift = 0, n = 0;
  for (const p of pts) {
    const pa = project(p, a, W, H), pb = project(p, b, W, H);
    if (!pa.visible && !pb.visible) continue;
    // a point only visible in one framing counts as fully different
    shift += pa.visible && pb.visible ? Math.min(1, Math.hypot(pa.x - pb.x, pa.y - pb.y) / W) : 1;
    n++;
  }
  const da = a.look.clone().sub(a.pos).normalize(), db = b.look.clone().sub(b.pos).normalize();
  const angle = (Math.acos(THREE.MathUtils.clamp(da.dot(db), -1, 1)) * 180) / Math.PI;
  const ref = pts[0];
  const scale = pxPerMetre(ref, b, H) / Math.max(1e-6, pxPerMetre(ref, a, H));
  return { shift: n ? shift / n : 1, angle, scale };
}

const rot0Cache = new WeakMap<Shot3D, Record<string, number>>();
// Camera correction samples are deterministic at 0.1 s intervals. Cache them per shot so a
// 60 FPS frame audit does not repeat the same obstacle/framing search six times per sample.
type DirectionSample = {
  raw: CamState;
  res: ReturnType<typeof directCameraPlacement>;
  dPos: THREE.Vector3;
  dLook: THREE.Vector3;
  dFov: number;
};
const directionSampleCache = new WeakMap<Shot3D, Map<number, DirectionSample>>();

/** Actors' facing at t=0 (cached per shot). Cameras orient on this so a swap/turn never flips the camera. */
function rotAtStart(ctx: ShotCtx, cast: Record<string, CastMember>, now: Record<string, ActorState>, t: number): Record<string, number> {
  let r = rot0Cache.get(ctx.shot);
  if (r) return r;
  if (t === 0) r = Object.fromEntries(Object.entries(now).map(([k, v]) => [k, v.rot]));
  else {
    const setKey = SETS[ctx.shot.set] ? ctx.shot.set : 'suburb';
    const { actors } = resolveShotActors(ctx.shot, 0, ctx.words, setKey, ctx.dur);
    r = {};
    actors.forEach(a => { if (!(a.id in r!)) r![a.id] = evalActor(a, cast[a.id] || cast.hero, 0, seedOf(a.id), undefined, ctx.start).rot; });
  }
  rot0Cache.set(ctx.shot, r);
  return r;
}

const flowCache = new WeakMap<Shot3D, FlowInfo>();

/**
 * Decide whether the cut from `prev` into `cur` should play as one continuous camera move.
 * Same set + same lighting + the framings barely differ on screen = a "jump cut" → flow.
 * Real angle changes stay cuts. `cut: "flow"` forces flow; any other explicit cut type forces a cut.
 */
export function flowInfo(prev: ShotCtx, cur: ShotCtx, cast: Record<string, CastMember>): FlowInfo {
  const cached = flowCache.get(cur.shot);
  if (cached) return cached;
  let info: FlowInfo;
  const sameSet = prev.shot.set === cur.shot.set && (prev.shot.time || '') === (cur.shot.time || '');
  if (!sameSet) info = { on: false, camBlend: 0, actorBlend: 0, reason: 'different set/lighting' };
  else if (cur.shot.cut && cur.shot.cut !== 'flow') info = { on: false, camBlend: 0, actorBlend: 0, reason: `explicit ${cur.shot.cut}` };
  else {
    const a = evalShot(prev, prev.dur, cast);
    const b = evalShot(cur, 0, cast);
    // measure on characters present in both shots (the subject the eye tracks across the cut)
    const common = b.states.filter(s => a.byId[s.spec.id]);
    const pts = common.length ? [...common.map(s => a.byId[s.spec.id].anchors.head), ...common.map(s => s.anchors.head)] : [];
    const d = framingDelta(a.cam, b.cam, pts);
    const jump = d.shift < 0.14 && d.angle < 20 && d.scale > 0.78 && d.scale < 1.28;
    const force = cur.shot.cut === 'flow';
    const on = force || jump;
    info = {
      on,
      camBlend: on ? THREE.MathUtils.clamp(0.5 + d.shift * 3 + d.angle / 40 + Math.abs(Math.log(d.scale)) * 1.2, 0.5, force ? 1.6 : 1.1) : 0,
      actorBlend: on ? 0.45 : 0,
      reason: force ? 'cut: flow' : jump ? 'near-identical framing (jump cut) → continuous move' : 'different view → cut',
      screenShift: +d.shift.toFixed(3), angle: +d.angle.toFixed(1), scale: +d.scale.toFixed(2),
    };
  }
  flowCache.set(cur.shot, info);
  return info;
}

/** Pull a camera that ended up behind a wall / under the floor / above the ceiling back inside the
 *  room along its sight line (keeps the direction, tightens the framing). Returns how far it moved. */
function keepInRoom(cam: CamState, room: { min: Vec3; max: Vec3 }, m = 0.15): number {
  const L = cam.look, P = cam.pos;
  let s = 1;
  for (let k = 0; k < 3; k++) {
    const l = L.getComponent(k), p = P.getComponent(k), d = p - l;
    const lo = room.min[k] + m, hi = room.max[k] - m;
    if (p < lo && d < 0) s = Math.min(s, (lo - l) / d);
    if (p > hi && d > 0) s = Math.min(s, (hi - l) / d);
  }
  if (s >= 1) return 0;
  s = Math.max(0.05, s);
  const moved = P.distanceTo(L) * (1 - s);
  cam.pos = L.clone().add(P.clone().sub(L).multiplyScalar(s));
  return moved;
}

export function evalShot(ctx: ShotCtx, t: number, cast: Record<string, CastMember>, prev?: ShotCtx): SceneState {
  const { shot, dur, words } = ctx;
  const def = SETS[shot.set] || SETS.suburb;
  const setKey = SETS[shot.set] ? shot.set : 'suburb';
  const palKey = shot.time || def.palette;
  const fx = shot.fx;
  const freezeLocalAt = fx?.freeze === undefined || fx.freeze === false ? undefined : typeof fx.freeze === 'number' ? fx.freeze : 0;
  const resumeLocalAt = typeof fx?.resumeAt === 'number' && freezeLocalAt !== undefined && fx.resumeAt > freezeLocalAt ? fx.resumeAt : undefined;
  const localWorldTimeAt = (at: number) => freezeLocalAt === undefined || at < freezeLocalAt
    ? at
    : resumeLocalAt !== undefined && at >= resumeLocalAt
      ? at - (resumeLocalAt - freezeLocalAt)
      : freezeLocalAt;
  const worldTime = localWorldTimeAt(t);
  const globalNow = ctx.start + t;
  const freezeAtGlobal = typeof fx?.freezeAtGlobal === 'number' ? fx.freezeAtGlobal : freezeLocalAt === undefined ? undefined : ctx.start + freezeLocalAt;
  const resumeAtGlobal = typeof fx?.resumeAtGlobal === 'number' ? fx.resumeAtGlobal : resumeLocalAt === undefined ? undefined : ctx.start + resumeLocalAt;
  const frozen = freezeAtGlobal !== undefined && globalNow >= freezeAtGlobal && (resumeAtGlobal === undefined || globalNow < resumeAtGlobal);
  const worldClock = freezeAtGlobal === undefined || globalNow < freezeAtGlobal
    ? globalNow
    : resumeAtGlobal !== undefined && globalNow >= resumeAtGlobal
      ? globalNow - (resumeAtGlobal - freezeAtGlobal)
      : freezeAtGlobal;
  const actorTime = (a: ActorInShot, at: number) => a.id === 'hero' ? at : localWorldTimeAt(at);
  const { actors, swap } = resolveShotActors(shot, t, words, setKey, dur);
  const dup: Record<string, number> = {};
  const seeds = actors.map(a => { const n = dup[a.id] = (dup[a.id] ?? -1) + 1; return seedOf(a.id, n); });
  // pass 1: bodies without head look-at, so the camera can frame them
  const first: Record<string, ActorState> = {};
  actors.forEach((a, i) => { const k = first[a.id] ? `${a.id}#${i}` : a.id; const at = actorTime(a, t); first[k] = evalActor(a, cast[a.id] || cast.hero, at, seeds[i], undefined, ctx.start + at); });
  const fallback: Vec3 = def.marks.center || Object.values(def.marks)[0] || [0, 0, 0];
  const camSpec = shot.camera && (shot.camera.moveAt || shot.camera.path) ? {
    ...shot.camera,
    moveAt: shot.camera.moveAt?.map(x => cue(x, words, 0)) as [number, number] | undefined,
    path: shot.camera.path?.map(k => ({ ...k, t: cue(k.t, words, 0) })),
  } : shot.camera;
  const previousCameraMove = prev?.shot.camera?.move === 'auto'
    ? resolveCameraMove(prev.shot.camera, prev.shot.id || 'previous-shot', (prev.shot.actors || []).length).move
    : prev?.shot.camera?.move;
  let cam = solveCamera(camSpec, t, dur, first, fallback, rotAtStart(ctx, cast, first, t), shot.id || `shot-${ctx.start}`, previousCameraMove);
  let camOut = def.room ? keepInRoom(cam, def.room) : 0;
  if (shot.fx?.shake) cam = shake(cam, t, 0.03 * shot.fx.shake, 18, 4);
  const GRID = 0.1;
  const sampleDirection = (tt: number): DirectionSample => {
    const { actors: aa } = resolveShotActors(shot, tt, words, setKey, dur);
    const fs: Record<string, ActorState> = {};
    aa.forEach((a, i) => { const k = fs[a.id] ? `${a.id}#${i}` : a.id; const at = actorTime(a, tt); fs[k] = evalActor(a, cast[a.id] || cast.hero, at, seeds[i], undefined, ctx.start + at); });
    const raw = solveCamera(camSpec, tt, dur, fs, fallback, rotAtStart(ctx, cast, fs, tt), shot.id || `shot-${ctx.start}`, previousCameraMove);
    if (def.room) keepInRoom(raw, def.room);
    const res = directCameraPlacement(raw, def, fs, camSpec);
    return { raw, res, dPos: res.cam.pos.clone().sub(raw.pos), dLook: res.cam.look.clone().sub(raw.look), dFov: res.cam.fov - raw.fov };
  };
  let directionSamples = directionSampleCache.get(shot);
  if (!directionSamples) { directionSamples = new Map(); directionSampleCache.set(shot, directionSamples); }
  const sampleDirectionAt = (tt: number): DirectionSample => {
    const key = Math.round(tt * 1000);
    const cached = directionSamples!.get(key);
    if (cached) return cached;
    const sample = sampleDirection(tt);
    directionSamples!.set(key, sample);
    // Bound memory for unusually long authored shots.
    if (directionSamples!.size > 2048) directionSamples!.delete(directionSamples!.keys().next().value!);
    return sample;
  };
  const smoothedDirection = (current: CamState, tt: number): ReturnType<typeof directCameraPlacement> => {
    const t0 = Math.min(Math.floor(tt / GRID + 1e-9) * GRID, dur), t1 = Math.min(t0 + GRID, dur);
    const a = sampleDirectionAt(t0), b = t1 > t0 + 1e-9 ? sampleDirectionAt(t1) : a;
    if (!a.res.adjusted && !b.res.adjusted) return { cam: current, adjusted: false, correction: 0 };
    const k = t1 > t0 ? ease(Math.min(1, Math.max(0, (tt - t0) / (t1 - t0)))) : 0;
    const out: CamState = { ...current, pos: current.pos.clone().add(a.dPos.clone().lerp(b.dPos, k)), look: current.look.clone().add(a.dLook.clone().lerp(b.dLook, k)), fov: current.fov + a.dFov + (b.dFov - a.dFov) * k };
    const nearest = k < 0.5 ? a.res : b.res;
    // safety net: if the interpolated lens still violates a rule at this exact t, apply the (now small) residual correction
    const residual = directCameraPlacement(out, def, first, camSpec);
    if (residual.adjusted) return { cam: residual.cam, adjusted: true, correction: residual.cam.pos.distanceTo(current.pos), blocker: residual.blocker || nearest.blocker, unresolved: residual.unresolved };
    return { cam: out, adjusted: true, correction: out.pos.distanceTo(current.pos), blocker: nearest.blocker, unresolved: nearest.unresolved };
  };
  // continuity with the previous shot (same set, near-identical framing): one flowing move
  const flow = prev ? flowInfo(prev, ctx, cast) : undefined;
  let prevEnd: SceneState | undefined;
  if (flow?.on && (t < flow.camBlend || t < flow.actorBlend)) prevEnd = evalShot(prev!, prev!.dur, cast);
  if (flow?.on && prevEnd && t < flow.camBlend) cam = orbitBlend(prevEnd.cam, cam, ease(t / flow.camBlend));
  // Apply obstacle and subject-safe-frame correction after shake/flow so the final lens position
  // for this exact rendered frame is what gets collision-tested.
  // V4 re-ran a discrete candidate search on every frame, so the lens popped (audit [snap]: 17-38 % in one frame) whenever
  // the winning candidate or the on/off decision flipped. The correction is now sampled on a fixed 0.1 s grid and
  // interpolated (smoothstep): a deterministic function of t, so out-of-order frame rendering stays reproducible.
  const directedCamera = smoothedDirection(cam, t);
  cam = directedCamera.cam;
  if (def.room) camOut += keepInRoom(cam, def.room);
  // pass 2: with look-at targets (other actors' heads, points, or the camera)
  let states = actors.map((a, i) => {
    const at = actorTime(a, t);
    return evalActor(a, cast[a.id] || cast.hero, at, seeds[i], target =>
      target === 'camera' ? cam.pos : typeof target === 'string' ? first[target]?.anchors.head : new THREE.Vector3(...target), ctx.start + at);
  });
  if (flow?.on && prevEnd && t < flow.actorBlend) {
    const k = ease(t / flow.actorBlend);
    states = states.map(s => (prevEnd!.byId[s.spec.id] ? blendStates(prevEnd!.byId[s.spec.id], s, k) : s));
  }
  const byId: Record<string, ActorState> = {};
  states.forEach(s => { if (!byId[s.spec.id]) byId[s.spec.id] = s; });
  const props = (shot.props || []).map(p => {
    let pos = place(p.pos, setKey);
    if (p.follow) {
      // ride along under an actor (e.g. a skateboard), optionally switching actor at given times
      const keys = typeof p.follow === 'string' ? [{ t: 0, id: p.follow }] : p.follow.map(k => ({ ...k, t: cue(k.t as number | string, words, 0) }));
      const cur = [...keys].reverse().find(k => worldTime >= k.t) || keys[0];
      const st = byId[cur.id];
      if (st) pos = [st.pos[0], st.pos[1] - 0.1, st.pos[2]];
    }
    const ignite = (p as { ignite?: number | string }).ignite;
    // prop paths take word cues too ("@stops-0.2"), so moving props stay on the narration after re-voicing
    const path = p.follow || !p.path ? undefined : p.path.map(k => ({ ...k, t: cue(k.t as number | string, words, 0) }));
    return { ...p, pos, path, ...(ignite !== undefined ? { ignite: cue(ignite, words, 0) } : {}) } as PropSpec;
  });
  return { setKey, def, palKey, actors, states, byId, cam, swap, frozen, worldTime, worldClock, props, flow, camOut, cameraAdjusted: directedCamera.adjusted, cameraCorrection: directedCamera.correction, cameraBlocker: directedCamera.unresolved };
}
