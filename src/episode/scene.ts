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
    performance: a.performance?.map(action => ({ ...action, t: cue(action.t as number | string, words, 0) })),
  }, setKey));
  actors = directActorStaging(actors, SETS[setKey]).actors;
  const directorShot = {
    ...shot,
    props: (shot.props || []).flatMap(prop => prop.pos === undefined
      ? []
      : [{ type: prop.type, pos: place(prop.pos, setKey) }]),
  };
  actors = directActorPerformance(directorShot, actors, duration);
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
// Camera correction samples are deterministic at exact 60 FPS intervals. Cache them per shot
// so audits and cloud rendering reuse each frame's collision/framing solution.
type DirectionSample = {
  raw: CamState;
  res: ReturnType<typeof directCameraPlacement>;
  dPos: THREE.Vector3;
  dLook: THREE.Vector3;
  dFov: number;
  targetsFor: (camera: CamState) => Record<string, ActorState>;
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
  // Work out shot-to-shot flow before caching camera corrections so the sampled safety plan
  // is built against the same base camera that the renderer will actually use.
  const GRID = 1 / 60; // One exact correction sample per deliverable frame.
  const flow = prev ? flowInfo(prev, ctx, cast) : undefined;
  let prevEnd: SceneState | undefined;
  // Every sample in this shot uses the same previous-shot endpoint, including samples
  // precomputed after a random-access frame request.
  if (flow?.on) prevEnd = evalShot(prev!, prev!.dur, cast);
  const sampleDirection = (tt: number, preference?: { pos: THREE.Vector3; look: THREE.Vector3; fov: number }): DirectionSample => {
    const { actors: aa } = resolveShotActors(shot, tt, words, setKey, dur);
    const fs: Record<string, ActorState> = {};
    aa.forEach((a, i) => { const k = fs[a.id] ? `${a.id}#${i}` : a.id; const at = actorTime(a, tt); fs[k] = evalActor(a, cast[a.id] || cast.hero, at, seeds[i], undefined, ctx.start + at); });
    let raw = solveCamera(camSpec, tt, dur, fs, fallback, rotAtStart(ctx, cast, fs, tt), shot.id || `shot-${ctx.start}`, previousCameraMove);
    if (def.room) keepInRoom(raw, def.room);
    if (shot.fx?.shake) raw = shake(raw, tt, 0.03 * shot.fx.shake, 18, 4);
    if (flow?.on && prevEnd && tt < flow.camBlend) raw = orbitBlend(prevEnd.cam, raw, ease(tt / flow.camBlend));
    if (def.room) keepInRoom(raw, def.room);

    // First solve static geometry, then re-evaluate camera-facing heads against that lens.
    // Both corrections are sampled and interpolated; they are never applied as a hard per-frame snap.
    let correctionBase = raw;
    let res = directCameraPlacement(raw, def, fs, camSpec, preference);
    // After a blocker clears, release the avoidance lane gradually instead of dropping a
    // metre-scale offset in one frame. The decayed candidate is collision-checked again.
    if (!res.adjusted && preference &&
        (preference.pos.length() > 0.01 || preference.look.length() > 0.01 || Math.abs(preference.fov) > 0.01)) {
      const decay = 0.94;
      correctionBase = {
        ...raw,
        pos: raw.pos.clone().add(preference.pos.clone().multiplyScalar(decay)),
        look: raw.look.clone().add(preference.look.clone().multiplyScalar(decay)),
        fov: raw.fov + preference.fov * decay,
      };
      res = directCameraPlacement(correctionBase, def, fs, camSpec, {
        pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 0,
      });
      res = {
        ...res,
        adjusted: true,
        correction: res.cam.pos.distanceTo(raw.pos),
      };
    }
    const finalTargetsFor = (camera: CamState): Record<string, ActorState> => {
      let finalStates = aa.map((a, i) => {
        const at = actorTime(a, tt);
        return evalActor(a, cast[a.id] || cast.hero, at, seeds[i], target => {
          if (target === 'camera') return camera.pos;
          if (typeof target !== 'string') return new THREE.Vector3(...target);
          const actorAnchor = /^actor:(.+):(head|headTop|chest|hips|handL|handR)$/.exec(target);
          if (actorAnchor) return fs[actorAnchor[1]]?.anchors[actorAnchor[2] as keyof ActorState['anchors']];
          return fs[target]?.anchors.head;
        }, ctx.start + at);
      });
      if (flow?.on && prevEnd && tt < flow.actorBlend) {
        const k = ease(tt / flow.actorBlend);
        finalStates = finalStates.map(state => prevEnd!.byId[state.spec.id]
          ? blendStates(prevEnd!.byId[state.spec.id], state, k)
          : state);
      }
      const targets: Record<string, ActorState> = {};
      finalStates.forEach(state => { if (!targets[state.spec.id]) targets[state.spec.id] = state; });
      return targets;
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      const finalPreference = {
        pos: res.cam.pos.clone().sub(correctionBase.pos),
        look: res.cam.look.clone().sub(correctionBase.look),
        fov: res.cam.fov - correctionBase.fov,
      };
      // Re-solve from the same raw camera, but bias the search toward the correction already
      // chosen for its pre-look-at pose. This keeps the lens on one continuous avoidance lane.
      const finalFrame = directCameraPlacement(correctionBase, def, finalTargetsFor(res.cam), camSpec, finalPreference);
      if (!finalFrame.adjusted) break;
      res = {
        ...finalFrame,
        blocker: finalFrame.blocker || res.blocker,
        unresolved: finalFrame.unresolved || res.unresolved,
      };
    }
    return {
      raw, res,
      dPos: res.cam.pos.clone().sub(raw.pos),
      dLook: res.cam.look.clone().sub(raw.look),
      dFov: res.cam.fov - raw.fov,
      targetsFor: finalTargetsFor,
    };
  };
  let directionSamples = directionSampleCache.get(shot);
  if (!directionSamples) { directionSamples = new Map(); directionSampleCache.set(shot, directionSamples); }
  const sampleDirectionAt = (tt: number): DirectionSample => {
    const key = Math.max(0, Math.round(tt / GRID));
    const step = 1;
    // Render workers can request frames out of order. Build every missing correction sample
    // from time zero in chronological order so the temporal lane choice is deterministic.
    let previousKey = -1;
    for (const cachedKey of directionSamples!.keys()) {
      if (cachedKey < key && cachedKey > previousKey) previousKey = cachedKey;
    }
    let preference = previousKey >= 0
      ? (() => {
        const previous = directionSamples!.get(previousKey)!;
        return { pos: previous.dPos, look: previous.dLook, fov: previous.dFov };
      })()
      : undefined;
    for (let index = previousKey + step; index <= key; index += step) {
      const cached = directionSamples!.get(index);
      if (cached) {
        preference = { pos: cached.dPos, look: cached.dLook, fov: cached.dFov };
        continue;
      }
      const at = Math.min(index * GRID, dur);
      const sample = sampleDirection(at, preference);
      directionSamples!.set(index, sample);
      preference = { pos: sample.dPos, look: sample.dLook, fov: sample.dFov };
    }
    const result = directionSamples!.get(key);
    if (!result) throw new Error(`Camera correction planner did not create sample ${key} for shot ${shot.id || 'unknown'}.`);
    return result;
  };
  const smoothedDirection = (_current: CamState, tt: number): ReturnType<typeof directCameraPlacement> => {
    // Build a forward temporal camera route, then project it back onto the exact safe set for
    // this frame. Unlike plain Gaussian averaging, the safety projection cannot dilute a
    // required obstacle/head/framing correction. The endpoint is the exact per-frame solution;
    // binary search finds the smallest blend from the smooth route that remains fully safe.
    const currentIndex = Math.max(0, Math.floor(tt / GRID + 1e-9));
    const current = sampleDirectionAt(Math.min(currentIndex * GRID, dur));
    const HORIZON_FRAMES = 30;
    const KERNEL_CENTER = 10;
    const KERNEL_SIGMA = 8;
    let totalWeight = 0;
    const smoothPos = new THREE.Vector3();
    const smoothLook = new THREE.Vector3();
    let smoothFov = 0;
    for (let offset = 0; offset <= HORIZON_FRAMES; offset++) {
      const at = Math.min((currentIndex + offset) * GRID, dur);
      const sample = sampleDirectionAt(at);
      const z = (offset - KERNEL_CENTER) / KERNEL_SIGMA;
      const weight = Math.exp(-0.5 * z * z);
      totalWeight += weight;
      smoothPos.addScaledVector(sample.dPos, weight);
      smoothLook.addScaledVector(sample.dLook, weight);
      smoothFov += sample.dFov * weight;
      if (at >= dur) break;
    }
    if (totalWeight > 0) {
      smoothPos.multiplyScalar(1 / totalWeight);
      smoothLook.multiplyScalar(1 / totalWeight);
      smoothFov /= totalWeight;
    }

    // During a same-set flowing cut, anchor the route to the previous shot's final lens.
    // Gradually introduce look-ahead corrections over the authored camera blend so frame zero
    // is exactly continuous rather than inheriting a future shot's avoidance offset immediately.
    const flowStart = Boolean(flow?.on && prevEnd && tt <= 1e-9);
    const flowWeight = flow?.on && prevEnd
      ? ease(Math.min(1, Math.max(0, tt / Math.max(0.1, flow.camBlend))))
      : 1;
    // Frame zero belongs visually to the outgoing shot. Begin the incoming shot's new lens
    // correction from zero and ease it in; allow only composition overflow at this exact
    // continuity frame, never a room/obstacle/head/sight-line collision.
    const plannedPos = smoothPos.clone().multiplyScalar(flowWeight);
    const plannedLook = smoothLook.clone().multiplyScalar(flowWeight);
    const plannedFov = smoothFov * flowWeight;

    const candidateAt = (alpha: number) => {
      const dPos = plannedPos.clone().lerp(current.dPos, alpha);
      const dLook = plannedLook.clone().lerp(current.dLook, alpha);
      const dFov = plannedFov + (current.dFov - plannedFov) * alpha;
      const cam: CamState = {
        ...current.raw,
        pos: current.raw.pos.clone().add(dPos),
        look: current.raw.look.clone().add(dLook),
        fov: current.raw.fov + dFov,
      };
      const safety = directCameraPlacement(cam, def, current.targetsFor(cam), camSpec, undefined, flowStart);
      return {
        cam,
        safe: !safety.adjusted && !safety.unresolved,
        safety,
      };
    };

    const smooth = candidateAt(0);
    if (smooth.safe) {
      return {
        cam: smooth.cam,
        adjusted: smooth.cam.pos.distanceTo(current.raw.pos) > 1e-4,
        correction: smooth.cam.pos.distanceTo(current.raw.pos),
        blocker: current.res.blocker,
        unresolved: current.res.unresolved,
      };
    }

    // Exact per-frame correction is the guaranteed safe endpoint. Find the least movement
    // toward it that clears all current-frame geometric and subject-framing constraints.
    const exact = candidateAt(1);
    if (!exact.safe) {
      return {
        cam: current.res.cam,
        adjusted: current.res.adjusted,
        correction: current.res.correction,
        blocker: current.res.blocker || exact.safety.blocker,
        unresolved: current.res.unresolved || exact.safety.unresolved || 'camera-safety-endpoint-not-safe',
      };
    }
    let low = 0, high = 1;
    for (let iteration = 0; iteration < 10; iteration++) {
      const mid = (low + high) / 2;
      if (candidateAt(mid).safe) high = mid;
      else low = mid;
    }
    const chosen = candidateAt(high);
    return {
      cam: chosen.safe ? chosen.cam : current.res.cam,
      adjusted: true,
      correction: (chosen.safe ? chosen.cam : current.res.cam).pos.distanceTo(current.raw.pos),
      blocker: current.res.blocker,
      unresolved: current.res.unresolved,
    };
  };
  // Continuity with the previous shot (same set, near-identical framing) is included in
  // the precomputed correction samples; do not re-run a discontinuous placement search here.
  if (flow?.on && prevEnd && t < flow.camBlend) cam = orbitBlend(prevEnd.cam, cam, ease(t / flow.camBlend));
  // Obstacle and subject-safe-frame corrections use the exact temporally planned 60fps sample.
  // Final head-facing corrections are included before the lens is returned to the renderer.
  let directedCamera = smoothedDirection(cam, t);
  cam = directedCamera.cam;
  // The first rendered frame of a flowing cut is the outgoing shot's final composition.
  // The incoming correction planner may need a different safe lane, but it must not move
  // the boundary frame: the outgoing lens has already passed the same set's geometry checks.
  if (flow?.on && prevEnd && t <= 1e-9) {
    const boundarySafety = directCameraPlacement(prevEnd.cam, def, first, camSpec, undefined, true);
    if (!boundarySafety.unresolved && !boundarySafety.adjusted) cam = prevEnd.cam;
  }
  if (def.room) camOut += keepInRoom(cam, def.room);

  const evaluateFinalStates = (camera: CamState) => actors.map((a, i) => {
    const at = actorTime(a, t);
    return evalActor(a, cast[a.id] || cast.hero, at, seeds[i], target => {
      if (target === 'camera') return camera.pos;
      if (typeof target !== 'string') return new THREE.Vector3(...target);
      const actorAnchor = /^actor:(.+):(head|headTop|chest|hips|handL|handR)$/.exec(target);
      if (actorAnchor) return first[actorAnchor[1]]?.anchors[actorAnchor[2] as keyof ActorState['anchors']];
      return first[target]?.anchors.head;
    }, ctx.start + at);
  });
  const applyFlowActorBlend = (next: ActorState[]) => {
    if (flow?.on && prevEnd && t < flow.actorBlend) {
      const k = ease(t / flow.actorBlend);
      return next.map(s => (prevEnd!.byId[s.spec.id] ? blendStates(prevEnd!.byId[s.spec.id], s, k) : s));
    }
    return next;
  };

  // Pass 2: evaluate the exact head-facing poses drawn by the renderer. The matching
  // camera correction was already computed at neighbouring fixed-time samples above.
  let states = applyFlowActorBlend(evaluateFinalStates(cam));
  const finalTargets: Record<string, ActorState> = {};
  states.forEach(state => { if (!finalTargets[state.spec.id]) finalTargets[state.spec.id] = state; });
  // Validate at the real frame time but never hard-snap the lens here. If interpolation is
  // insufficient, surface a release-blocking residual so the sample cadence/plan is improved.
  const exactSafety = directCameraPlacement(cam, def, finalTargets, camSpec, undefined, Boolean(flow?.on && prevEnd && t <= 1e-9));
  const residualDistance = exactSafety.adjusted ? exactSafety.cam.pos.distanceTo(cam.pos) : 0;
  if (exactSafety.unresolved || residualDistance > 0.12) {
    directedCamera = {
      ...directedCamera,
      correction: Math.max(directedCamera.correction, residualDistance),
      blocker: exactSafety.blocker || directedCamera.blocker,
      unresolved: exactSafety.unresolved || `interpolated-camera-safety-residual:${residualDistance.toFixed(2)}m`,
    };
  }

  const byId: Record<string, ActorState> = {};
  states.forEach(s => { if (!byId[s.spec.id]) byId[s.spec.id] = s; });
  const resolvedProps = (shot.props || []).map(p => {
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

  // A world prop transfers to the actor's hand when its matching pickup/receive action attaches
  // it. Hide only the nearest matching static instance; other objects of the same type remain.
  const claimedHeldPropInstances = new Set<number>();
  for (const state of states) {
    for (const propType of [...new Set(Object.values(state.heldProps || {}).filter(Boolean))]) {
      let nearestIndex = -1;
      let nearestDistance = Infinity;
      resolvedProps.forEach((prop, index) => {
        if (claimedHeldPropInstances.has(index) || prop.follow || prop.path || prop.type !== propType || !prop.pos) return;
        const distance = Math.hypot(prop.pos[0] - state.pos[0], prop.pos[2] - state.pos[2]);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestIndex = index;
        }
      });
      if (nearestIndex >= 0 && nearestDistance <= 1.45) claimedHeldPropInstances.add(nearestIndex);
    }
  }
  const props = resolvedProps.filter((_prop, index) => !claimedHeldPropInstances.has(index));
  return { setKey, def, palKey, actors, states, byId, cam, swap, frozen, worldTime, worldClock, props, flow, camOut, cameraAdjusted: directedCamera.adjusted, cameraCorrection: directedCamera.correction, cameraBlocker: directedCamera.unresolved };
}
