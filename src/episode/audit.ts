// Pre-render scene audit: walks every frame of every 3D shot through evalShot (the same code the
// renderer uses) and checks numbers, not pictures. Run: node tools/qa.cjs audit <slug>
import * as THREE from 'three';
import { at, type ActorState } from '../engine/actor';
import { project, pxPerMetre, type CamState } from '../engine/cam';
import type { CastMember, Episode, Overlay, Shot3D, Timing } from '../types';
import { castOf } from './resolve';
import { evalShot, flowInfo, framingDelta, type ShotCtx } from './scene';
import { solveActorAnchoredPlacement, solveOverlayLayout, projectActorObstacle, projectBubbleObstacle, type ActorObstacle, type LayoutOverlay } from './smart-layout';
import { cue } from './cue';

export type Finding = { sev: 'error' | 'warn'; shot: number; id?: string; t?: number; check: string; msg: string };
export type AuditEvent = { shot: number; id?: string; t: number; kind: 'swap' | 'jump' | 'flow' | 'cut'; what: string };
export type AuditReport = { findings: Finding[]; events: AuditEvent[]; flows: { shot: number; on: boolean; reason: string; shift?: number; angle?: number; scale?: number }[]; frames: number };

const W = 1920, H = 1080;
// running/sprinting has a flight phase where both feet are off the ground
const AIRBORNE = (s: ActorState) => s.pose.hipY > 0.08 || Math.abs(s.pose.body[0]) > 20 || (s.moving && s.speed > 2.5) || s.spec.gait === 'float' || (s.spec.path || []).some(p => p.gait === 'float');
const JOINTS = ['spine', 'head', 'armL', 'armR', 'legL', 'legR'] as const;

function poseDelta(a: ActorState, b: ActorState) {
  let m = 0;
  for (const j of JOINTS) {
    const pa = a.pose[j] as number[], pb = b.pose[j] as number[];
    for (let k = 0; k < Math.min(pa.length, pb.length); k++) m = Math.max(m, Math.abs(pa[k] - pb[k]));
  }
  return m;
}

const inFrame = (p: { x: number; y: number; visible: boolean }, m = 0.02) => p.visible && p.x > W * m && p.x < W * (1 - m) && p.y > H * m && p.y < H * (1 - m);

function cueStrings(shot: Shot3D) {
  const out: string[] = [];
  const add = (v: unknown) => { if (typeof v === 'string' && v.startsWith('@')) out.push(v); };
  add(shot.fx?.swap?.t);
  (shot.actors || []).forEach(a => (a.path || []).forEach(w => add(w.t)));
  (shot.overlays || []).forEach(o => { const x = o as { at?: unknown; until?: unknown; switchAt?: unknown }; add(x.at); add(x.until); add(x.switchAt); });
  (shot.sfx || []).forEach(c => add(c.t));
  (shot.actors || []).forEach(a => { (a.poses || []).forEach(k => add(k.t)); (a.faces || []).forEach(k => add(k.t)); });
  (shot.camera?.moveAt || []).forEach(add);
  (shot.camera?.path || []).forEach(k => add(k.t));
  (shot.props || []).forEach(p => { add((p as { ignite?: unknown }).ignite); (p.path || []).forEach(k => add(k.t)); });
  (shot.props || []).forEach(p => { const f = (p as { follow?: unknown }).follow; if (Array.isArray(f)) f.forEach(k => add((k as { t?: unknown }).t)); });
  return out;
}

export function auditEpisode(ep: Episode, timing: Timing): AuditReport {
  const fps = timing.fps || 60;
  const cast: Record<string, CastMember> = castOf(ep);
  const findings: Finding[] = [];
  const events: AuditEvent[] = [];
  const flows: AuditReport['flows'] = [];
  const seen = new Set<string>();
  const add = (f: Finding, key?: string) => {
    const k = key ?? `${f.shot}|${f.check}|${f.msg}`;
    if (seen.has(k)) return;
    seen.add(k);
    findings.push(f);
  };
  let frames = 0;
  const ctxOf = (i: number): ShotCtx => {
    const tm = timing.shots[i];
    const dur = Math.max(1, Math.round((tm.start + tm.dur) * fps) - Math.round(tm.start * fps)) / fps;
    return { shot: ep.shots[i] as Shot3D, dur, start: tm.start, words: tm.words };
  };

  const checkCues = (cues: string[], words: [string, number][], i: number, sid?: string) => {
    for (const c of cues) {
      const m = /^@([a-z0-9']+)(?:#(\d+))?/i.exec(c);
      const hits = m ? words.filter(([w]) => w === m[1].toLowerCase()).length : 0;
      if (!m || hits < (m[2] ? parseInt(m[2], 10) : 1)) add({ sev: 'error', shot: i, id: sid, check: 'cue', msg: `word cue "${c}" not found in this shot's narration` });
    }
  };
  const deepCues = (v: unknown, out: string[] = []): string[] => {
    if (typeof v === 'string' && /^@[\w']/.test(v)) out.push(v);
    else if (Array.isArray(v)) v.forEach(x => deepCues(x, out));
    else if (v && typeof v === 'object') Object.values(v).forEach(x => deepCues(x, out));
    return out;
  };

  // every frame must belong to a shot (the first shot covers any lead-in before it)
  timing.shots.forEach((tm, i) => {
    const prevEnd = i > 0 ? Math.round((timing.shots[i - 1].start + timing.shots[i - 1].dur) * fps) : 0;
    const gap = Math.round(tm.start * fps) - prevEnd;
    if (i > 0 && gap > 0) add({ sev: 'error', shot: i, id: ep.shots[i]?.id, check: 'timing', msg: `${gap} empty frame(s) before this shot (shot ${i - 1} ends at frame ${prevEnd}) — the video shows black there` });
  });

  ep.shots.forEach((shot, i) => {
    if (shot.kind === 'card') {
      checkCues(deepCues(shot), timing.shots[i]?.words || [], i, shot.id);
      return;
    }
    const s3 = shot as Shot3D;
    const ctx = ctxOf(i);
    const sid = s3.id;
    const prevShot = ep.shots[i - 1];
    const prev = prevShot && prevShot.kind !== 'card' ? ctxOf(i - 1) : undefined;
    const words = ctx.words || [];

    // --- word cues must resolve -----------------------------------------------------------
    checkCues(cueStrings(s3), words, i, sid);

    // --- flow / cut decision at the shot boundary ------------------------------------------
    if (prev) {
      const fl = flowInfo(prev, ctx, cast);
      flows.push({ shot: i, on: fl.on, reason: fl.reason, shift: fl.screenShift, angle: fl.angle, scale: fl.scale });
      events.push({ shot: i, id: sid, t: 0, kind: fl.on ? 'flow' : 'cut', what: fl.reason });
      if (!fl.on && prev.shot.set === s3.set && (prev.shot.time || '') === (s3.time || '') && s3.cut === 'cut') {
        const a = evalShot(prev, prev.dur, cast), b = evalShot(ctx, 0, cast);
        const d = framingDelta(a.cam, b.cam, [...a.states, ...b.states].map(s => s.anchors.head));
        if (d.shift < 0.14 && d.angle < 20) add({ sev: 'error', shot: i, id: sid, check: 'jumpcut', msg: `forced cut but the framing barely changes (subject moves ${(d.shift * 100).toFixed(1)}% of the width, ${d.angle.toFixed(0)}°) — remove cut:"cut" so it flows, or change the angle ≥30°` });
      }
      if (fl.on) {
        // continuity: a character that continues through a flowing move must not change place
        const a = evalShot(prev, prev.dur, cast), b = evalShot(ctx, 0, cast);
        for (const s of b.states) {
          const p = a.byId[s.spec.id];
          if (!p || s.spec.ghost) continue;
          const d = Math.hypot(p.pos[0] - s.pos[0], p.pos[2] - s.pos[2]);
          if (d > 0.3) add({ sev: 'error', shot: i, id: sid, t: 0, check: 'continuity', msg: `${s.spec.id} jumps ${d.toFixed(2)} m between shot ${i - 1} and ${i} during a continuous camera move — start them where the previous shot left them, or change the camera angle so it cuts` });
          const dr = Math.abs(((s.rot - p.rot + 540) % 360) - 180);
          if (dr > 35) add({ sev: 'warn', shot: i, id: sid, t: 0, check: 'continuity', msg: `${s.spec.id} turns ${dr.toFixed(0)}° across the continuous move (it will blend, but check it reads naturally)` });
        }
      }
    }

    // --- effects should be tied to the narration, or a re-voice silently de-syncs them ---------
    if (s3.fx?.swap && typeof s3.fx.swap.t === 'number' && s3.vo)
      add({ sev: 'warn', shot: i, id: sid, check: 'cue', msg: `swap time is a fixed ${s3.fx.swap.t}s — use a word cue ("@blink+0.75") so it stays on the spoken word after re-voicing${s3.fx.swap.keepPaths ? '; cue the path waypoints too' : ''}` });

    // --- timing sanity -----------------------------------------------------------------------
    const sw0 = evalShot(ctx, 0, cast).swap;
    if (s3.fx?.swap) {
      if (!sw0) add({ sev: 'error', shot: i, id: sid, check: 'swap', msg: `swap ids ${s3.fx.swap.ids.join('/')} are not both in this shot` });
      else if (sw0.t < 0.45 || sw0.t > ctx.dur - 0.25) add({ sev: 'error', shot: i, id: sid, check: 'swap', msg: `swap at ${sw0.t.toFixed(2)} s is too close to the shot edge (shot is ${ctx.dur.toFixed(2)} s; the blink needs 0.45 s before and the result ≥0.25 s after)` });
    }

    // --- frame-by-frame -----------------------------------------------------------------------
    const n = Math.max(1, Math.round(ctx.dur * fps));
    let prevStates: Record<string, ActorState> | null = null;
    let prevCam: CamState | null = null;
    const targets = (() => {
      const tg = s3.camera?.target;
      return typeof tg === 'string' ? [tg] : Array.isArray(tg) && typeof tg[0] === 'string' ? (tg as string[]) : [];
    })();
    // per actor: seconds spent moving while off-screen, before their last on-screen frame (exits are fine)
    const hidden: Record<string, { moving: number; lastSeen: number; from: number; to: number }[]> = {};
    // Match the renderer's stable layout obstacle set (opening, middle, closing pose).
    const layoutSamples = [0, 0.5, 0.98].map(k => evalShot(ctx, Math.min(ctx.dur, ctx.dur * k), cast, prev));
    const obstacleMap = new Map<string, ActorObstacle>();
    for (const sample of layoutSamples) for (const actor of sample.states) {
      if (actor.spec.ghost || actor.spec.hidden) continue;
      const obs = projectActorObstacle({
        id: actor.spec.id,
        head: project(actor.anchors.head, sample.cam, W, H),
        feet: project(actor.anchors.feet, sample.cam, W, H),
        hips: project(actor.anchors.hips, sample.cam, W, H),
        left: project(actor.anchors.handL, sample.cam, W, H),
        right: project(actor.anchors.handR, sample.cam, W, H),
        scale: pxPerMetre(actor.anchors.head, sample.cam, H),
      });
      const old = obstacleMap.get(actor.spec.id);
      if (!old) obstacleMap.set(actor.spec.id, obs);
      else if (obs.visible) {
        old.bounds = { left:Math.min(old.bounds.left,obs.bounds.left), top:Math.min(old.bounds.top,obs.bounds.top), right:Math.max(old.bounds.right,obs.bounds.right), bottom:Math.max(old.bounds.bottom,obs.bounds.bottom) };
        if (obs.faceBounds) old.faceBounds = old.faceBounds ? { left:Math.min(old.faceBounds.left,obs.faceBounds.left), top:Math.min(old.faceBounds.top,obs.faceBounds.top), right:Math.max(old.faceBounds.right,obs.faceBounds.right), bottom:Math.max(old.faceBounds.bottom,obs.faceBounds.bottom) } : obs.faceBounds;
      }
      for (const bubble of (s3.overlays || [])) if ((bubble.type === 'bubble' || bubble.type === 'thought') && bubble.actor === actor.spec.id) {
        const point = project(actor.anchors.headTop, sample.cam, W, H);
        const reserved = projectBubbleObstacle(`bubble-${actor.spec.id}-${bubble.type}`, point, bubble.text, pxPerMetre(actor.anchors.head, sample.cam, H), W, H, bubble.type === 'thought' ? 'thought' : 'speech');
        const previous = obstacleMap.get(reserved.id);
        if (!previous) obstacleMap.set(reserved.id, reserved);
        else if (reserved.visible) previous.bounds = { left:Math.min(previous.bounds.left,reserved.bounds.left), top:Math.min(previous.bounds.top,reserved.bounds.top), right:Math.max(previous.bounds.right,reserved.bounds.right), bottom:Math.max(previous.bounds.bottom,reserved.bounds.bottom) };
      }
    }
    const layoutable = new Set(['stat','stopwatch','title','news','counter','label','caption','hudList']);
    const overlaySpecs = (s3.overlays || []).filter(o=>layoutable.has(o.type) && !(o.type === 'stat' && Boolean(o.actor))).map(o=>{
      const raw = o as unknown as Omit<LayoutOverlay, 'at' | 'until'> & { at?: number | string; until?: number | string };
      return { ...raw, at: typeof raw.at === 'string' ? cue(raw.at,words,0) : raw.at ?? 0, until: typeof raw.until === 'string' ? cue(raw.until,words,ctx.dur) : raw.until ?? ctx.dur };
    });
    const actorStatSpecs = (s3.overlays || []).filter((o): o is Extract<Overlay, { type:'stat' }> => o.type === 'stat' && Boolean(o.actor))
      .map(o => ({ ...o, at: o.at ?? 0, until: o.until ?? ctx.dur }));
    const overlayLayoutChecks = new Set<string>();
    const actorStatChecks = new Set<string>();
    for (let f = 0; f < n; f++) {
      const t = f / fps;
      const sc = evalShot(ctx, t, cast, prev);
      frames++;
      const live = sc.states.filter(s => !s.spec.ghost);
      // Furniture interaction QC: supported actors must sit at the exact modeled surface height;
      // unsupported actors may not stand inside bed/seat/sofa collision footprints.
      for (const actor of live) {
        const supportId = actor.spec.support?.furnitureId;
        const supportZone = supportId ? sc.def.furniture?.[supportId] : undefined;
        if (actor.supportActive && actor.spec.support) {
          if (!supportZone) {
            add({ sev:'error', shot:i, id:sid, t, check:'furniture-support', msg:`${actor.spec.id} uses unknown support furniture "${supportId}".` }, `${i}|support-missing|${actor.spec.id}`);
          } else {
            const isReleasing = actor.spec.support.releaseAt !== undefined && t >= actor.spec.support.releaseAt;
            // During the explicit stand-up window the actor is expected to leave the seat. Before
            // release, hips must match the surface and the pelvis must remain over its footprint.
            if (!isReleasing) {
              const inside = Math.abs(actor.pos[0] - supportZone.center[0]) <= supportZone.halfExtents[0] + 0.22 && Math.abs(actor.pos[2] - supportZone.center[2]) <= supportZone.halfExtents[2] + 0.22;
              if (!inside) add({ sev:'error', shot:i, id:sid, t, check:'furniture-support', msg:`${actor.spec.id} is not positioned over supported furniture "${supportId}".` }, `${i}|support-footprint|${actor.spec.id}`);
              if (supportZone.seatHeight !== undefined) {
                const hipY = at(actor.bones.hips).y;
                if (Math.abs(hipY - supportZone.seatHeight) > 0.035) add({ sev:'error', shot:i, id:sid, t, check:'furniture-support', msg:`${actor.spec.id}'s hips are ${hipY.toFixed(3)} m high; ${supportId} seat surface is ${supportZone.seatHeight.toFixed(3)} m.` }, `${i}|support-height|${actor.spec.id}`);
              }
            }
            if (actor.moving) add({ sev:'error', shot:i, id:sid, t, check:'furniture-support', msg:`${actor.spec.id} has locomotion while seated/releasing from ${supportId}; keep movement locked until the stand-up completes.` }, `${i}|support-moving|${actor.spec.id}`);
            // A valid seat anchor does not excuse collision with a different table/seat/bed.
            for (const [otherId, other] of Object.entries(sc.def.furniture || {})) {
              if (otherId === supportId || !['chair','sofa','aircraft-seat','bed','table'].includes(other.kind)) continue;
              const padding = other.kind === 'table' ? 0.04 : 0.08;
              const overlapsOther = Math.abs(actor.pos[0] - other.center[0]) < other.halfExtents[0] + padding && Math.abs(actor.pos[2] - other.center[2]) < other.halfExtents[2] + padding;
              if (overlapsOther) add({ sev:'error', shot:i, id:sid, t, check:'furniture-collision', msg:`${actor.spec.id} is supported by ${supportId} but overlaps a separate ${other.kind} footprint "${otherId}".` }, `${i}|supported-other-furniture|${actor.spec.id}|${otherId}`);
            }
            const lowestSole = Math.min(at(actor.bones.footL).y, at(actor.bones.footR).y) - 0.045 * actor.scale;
            if (lowestSole < -0.025) add({ sev:'error', shot:i, id:sid, t, check:'furniture-grounding', msg:`${actor.spec.id} seated feet penetrate the floor by ${(-lowestSole).toFixed(3)} m.` }, `${i}|support-sole-ground|${actor.spec.id}`);
            if (lowestSole > 0.28) add({ sev:'warn', shot:i, id:sid, t, check:'furniture-grounding', msg:`${actor.spec.id} seated feet dangle ${lowestSole.toFixed(3)} m above the floor; review seat height/leg pose.` }, `${i}|support-sole-float|${actor.spec.id}`);
          }
        } else {
          for (const [zoneId, zone] of Object.entries(sc.def.furniture || {})) {
            if (!['chair','sofa','aircraft-seat','bed','table'].includes(zone.kind)) continue;
            const padding = zone.kind === 'table' ? 0.04 : 0.08;
            const inside = Math.abs(actor.pos[0] - zone.center[0]) < zone.halfExtents[0] + padding && Math.abs(actor.pos[2] - zone.center[2]) < zone.halfExtents[2] + padding;
            if (inside) add({ sev:'error', shot:i, id:sid, t, check:'furniture-collision', msg:`${actor.spec.id} is standing/moving inside the ${zone.kind} footprint "${zoneId}" without an active support anchor or clear stand-up position.` }, `${i}|furniture-collision|${actor.spec.id}|${zoneId}`);
          }
        }
      }
      // Audit active text/graphic placements at 4 Hz. The exact same deterministic solver runs in the renderer.
      if (f % 15 === 0 && overlaySpecs.length) {
        const active = overlaySpecs.filter(o => t >= Number(o.at) && t <= Number(o.until));
        if (active.length) {
          const placements = solveOverlayLayout(active, [...obstacleMap.values()]);
          active.forEach((overlay, oi) => {
            const placement = placements[oi];
            const key = `${overlay.type}|${placement.anchor}|${placement.overlapsFace}|${placement.overlapsSubject}|${placement.overlapsOverlay}`;
            if (placement.overlapsFace && !overlayLayoutChecks.has(`face|${overlay.type}`)) {
              overlayLayoutChecks.add(`face|${overlay.type}`);
              add({ sev:'error', shot:i, id:sid, t, check:'overlay-layout', msg:`${overlay.type} overlay cannot be placed without covering a character face; move/shorten it or change the camera composition.` }, `${i}|overlay-face|${overlay.type}`);
            } else if (placement.overlapsOverlay && !overlayLayoutChecks.has(`overlay|${overlay.type}`)) {
              overlayLayoutChecks.add(`overlay|${overlay.type}`);
              add({ sev:'error', shot:i, id:sid, t, check:'overlay-layout', msg:`${overlay.type} overlay still overlaps another active graphic after smart layout; reduce content or provide a different authored layout.` }, `${i}|overlay-overlap|${overlay.type}`);
            } else if (placement.overlapsSubject && !overlayLayoutChecks.has(`subject|${overlay.type}`)) {
              overlayLayoutChecks.add(`subject|${overlay.type}`);
              add({ sev:'warn', shot:i, id:sid, t, check:'overlay-layout', msg:`${overlay.type} overlay overlaps the projected character body; review the sampled frame even though the face remains clear.` }, `${i}|overlay-subject|${overlay.type}`);
            }
            void key;
          });
        }
      }
      // Actor-owned metrics use the same projected-head placement solver as the renderer.
      // Check these separately from screen-space overlays so the generic corner solver does not
      // incorrectly judge a head-anchored graphic as a free-floating stat card.
      if (f % 15 === 0 && actorStatSpecs.length) {
        for (const spec of actorStatSpecs) {
          if (t < spec.at || t > spec.until) continue;
          const actorId = spec.actor!;
          const ownerKey = `actor-stat-owner|${actorId}`;
          const owner = sc.byId[actorId];
          if (!owner) {
            if (!actorStatChecks.has(ownerKey)) {
              actorStatChecks.add(ownerKey);
              add({ sev:'error', shot:i, id:sid, t, check:'actor-stat-owner', msg:`Required statistic has no visible scene owner "${actorId}".` }, `${i}|actor-stat-missing|${actorId}`);
            }
            continue;
          }
          const point = project(owner.anchors.headTop, sc.cam, W, H);
          if (!point.visible) {
            if (!actorStatChecks.has(ownerKey)) {
              actorStatChecks.add(ownerKey);
              add({ sev:'error', shot:i, id:sid, t, check:'actor-stat-framing', msg:`Statistic owner "${actorId}" is outside the camera frame; its head-anchored graphic would be suppressed.` }, `${i}|actor-stat-offscreen|${actorId}`);
            }
            continue;
          }
          const scale = pxPerMetre(owner.anchors.head, sc.cam, H);
          const width = Math.min(520, Math.max(340, scale * 1.9));
          const hasSmall = Boolean(spec.label || (spec.unit && spec.unit.length > 2));
          const height = hasSmall ? 220 : 170;
          const placement = solveActorAnchoredPlacement(point, width, height, [...obstacleMap.values()], W, H, 64, 44, actorId);
          if (placement.overlapsFace && !actorStatChecks.has(`actor-stat-face|${actorId}`)) {
            actorStatChecks.add(`actor-stat-face|${actorId}`);
            add({ sev:'error', shot:i, id:sid, t, check:'actor-stat-face', msg:`Statistic for "${actorId}" cannot be placed without covering a character face; revise the camera framing or graphic scale.` }, `${i}|actor-stat-face|${actorId}`);
          } else if (placement.overlapsSubject && !actorStatChecks.has(`actor-stat-body|${actorId}`)) {
            actorStatChecks.add(`actor-stat-body|${actorId}`);
            add({ sev:'warn', shot:i, id:sid, t, check:'actor-stat-body', msg:`Statistic for "${actorId}" avoids all faces but overlaps a character silhouette; review the sampled frame.` }, `${i}|actor-stat-body|${actorId}`);
          }
          if (!inFrame({ x: placement.x, y: placement.y, visible: true }, 0.02) && !actorStatChecks.has(`actor-stat-frame|${actorId}`)) {
            actorStatChecks.add(`actor-stat-frame|${actorId}`);
            add({ sev:'error', shot:i, id:sid, t, check:'actor-stat-safe-frame', msg:`Statistic for "${actorId}" is outside the frame-safe area.` }, `${i}|actor-stat-safe|${actorId}`);
          }
        }
      }
      // swapper visible while blinking
      if (sc.swap && f === Math.round(Math.max(0, sc.swap.t - 0.3) * fps)) {
        const sw = sc.byId[sc.swap.ids[0]];
        if (sw && !inFrame(project(sw.anchors.head, sc.cam, W, H), 0.0))
          add({ sev: 'warn', shot: i, id: sid, t, check: 'framing', msg: `the swapper ${sc.swap.ids[0]} is off-screen during the blink (t=${t.toFixed(2)} s) — the viewer can't see who swaps; frame them, or accept if the shot is meant to reveal them` }, `${i}|swapperoff`);
      }
      // overlap: two bodies in the same space
      for (let a = 0; a < live.length; a++)
        for (let b = a + 1; b < live.length; b++) {
          const A = live[a], B = live[b];
          const d = Math.hypot(A.pos[0] - B.pos[0], A.pos[2] - B.pos[2]);
          const near = d < 0.42 * Math.min(A.scale, B.scale) + 0.05 && Math.abs(A.pos[1] - B.pos[1]) < 0.6;
          if (near && !(A.spec as { contact?: boolean }).contact && !(B.spec as { contact?: boolean }).contact)
            add({ sev: 'error', shot: i, id: sid, t, check: 'overlap', msg: `${A.spec.id} and ${B.spec.id} occupy the same spot (${d.toFixed(2)} m apart) from t=${t.toFixed(2)} s` }, `${i}|overlap|${A.spec.id}|${B.spec.id}`);
        }
      // swap contract
      if (sc.swap && t >= sc.swap.t + 0.02 && t < sc.swap.t + 0.1 && !sc.swap.keepPaths) {
        const [p0, p1] = sc.swap.pre;
        const s0 = sc.byId[sc.swap.ids[0]], s1 = sc.byId[sc.swap.ids[1]];
        const d0 = s0 ? Math.hypot(s0.pos[0] - (p1.pos as number[])[0], s0.pos[2] - (p1.pos as number[])[2]) : 99;
        const d1 = s1 ? Math.hypot(s1.pos[0] - (p0.pos as number[])[0], s1.pos[2] - (p0.pos as number[])[2]) : 99;
        if (d0 > 0.05 || d1 > 0.05) add({ sev: 'error', shot: i, id: sid, t, check: 'swap', msg: `swap did not trade places: ${sc.swap.ids[0]} is ${d0.toFixed(2)} m from ${sc.swap.ids[1]}'s old spot, ${sc.swap.ids[1]} is ${d1.toFixed(2)} m from ${sc.swap.ids[0]}'s` }, `${i}|swapcontract`);
      }
      if (sc.swap && f === Math.round(sc.swap.t * fps)) events.push({ shot: i, id: sid, t: sc.swap.t, kind: 'swap', what: `${sc.swap.ids[0]} ⇄ ${sc.swap.ids[1]}` });
      // camera behind a wall / outside the room (the engine pulls it in, but the framing is then tighter than written)
      if (sc.camOut > 0.05) add({ sev: 'warn', shot: i, id: sid, t, check: 'camera', msg: `camera was ${sc.camOut.toFixed(2)} m outside the room walls at t=${t.toFixed(2)} s; it is pulled inside along its sight line, so the framing is tighter than specified — check it, or move the camera` }, `${i}|camout`);
      if (sc.cameraBlocker) add({ sev: 'error', shot: i, id: sid, t, check: 'camera', msg: `camera director could not find a fully clear lens/sight-line position at t=${t.toFixed(2)} s (${sc.cameraBlocker})` }, `${i}|camera-blocker`);
      if (sc.cameraAdjusted && sc.cameraCorrection > 1.25) add({ sev: 'warn', shot: i, id: sid, t, check: 'camera-director', msg: `camera required a ${sc.cameraCorrection.toFixed(2)} m automatic reframe at t=${t.toFixed(2)} s; review the revised composition` }, `${i}|camera-director`);
      // camera inside a character
      for (const s of live) {
        if (sc.cam.pos.distanceTo(s.anchors.head) < 0.42 * s.scale) add({ sev: 'error', shot: i, id: sid, t, check: 'camera', msg: `camera is inside ${s.spec.id}'s head at t=${t.toFixed(2)} s` }, `${i}|camin|${s.spec.id}`);
      }
      // framing of camera targets
      for (const id of targets) {
        const s = sc.byId[id];
        if (!s) continue;
        const head = project(s.anchors.head, sc.cam, W, H), feet = project(s.anchors.feet, sc.cam, W, H);
        if (!head.visible) add({ sev: 'error', shot: i, id: sid, t, check: 'framing', msg: `camera target ${id} is behind the camera at t=${t.toFixed(2)} s` }, `${i}|behind|${id}`);
        else if (!inFrame(head, 0.0)) add({ sev: 'error', shot: i, id: sid, t, check: 'framing', msg: `camera target ${id}'s head leaves the frame at t=${t.toFixed(2)} s` }, `${i}|headout|${id}`);
        const shotSize = s3.camera?.shot || 'medium';
        if (['full', 'wide'].includes(shotSize) && head.visible && !inFrame(feet, 0.0)) add({ sev: 'warn', shot: i, id: sid, t, check: 'framing', msg: `${shotSize} shot but ${id}'s feet are out of frame at t=${t.toFixed(2)} s` }, `${i}|feetout|${id}`);
        const px = Math.abs(feet.y - head.y) + 0.24 * (H / 2);
        if (shotSize === 'wide' && head.visible && feet.visible && Math.abs(feet.y - head.y) < 60) add({ sev: 'warn', shot: i, id: sid, t, check: 'framing', msg: `${id} is tiny in frame (${Math.abs(feet.y - head.y).toFixed(0)} px tall)` }, `${i}|tiny|${id}`);
        void px;
      }
      // speakers should be on screen while they talk
      for (const s of live) {
        const talking = (s.spec.talk || []).some(([a, b]) => t >= a && t <= b);
        if (talking && !inFrame(project(s.anchors.head, sc.cam, W, H), 0.0)) add({ sev: 'warn', shot: i, id: sid, t, check: 'framing', msg: `${s.spec.id} talks off-screen at t=${t.toFixed(2)} s` }, `${i}|talkoff|${s.spec.id}`);
      }
      // Grounding uses the un-lifted floor height. pos[1] includes the visual correction
      // applied by composeState(), so comparing feet against it double-counts the correction.
      // A seated actor has a raised support root and is validated against the furniture mesh above.
      for (const s of live) {
        if (s.supportActive) continue;
        const foot = Math.min(at(s.bones.footL).y, at(s.bones.footR).y) - 0.045 * s.scale;
        const ground = s.groundY;
        if (!AIRBORNE(s) && foot < ground - 0.07) add({ sev: 'warn', shot: i, id: sid, t, check: 'grounding', msg: `${s.spec.id}'s feet sink ${(ground - foot).toFixed(2)} m into the floor at t=${t.toFixed(2)} s` }, `${i}|sink|${s.spec.id}`);
        if (foot > ground + 0.22 && !AIRBORNE(s)) add({ sev: 'warn', shot: i, id: sid, t, check: 'grounding', msg: `${s.spec.id} floats ${(foot - ground).toFixed(2)} m above the floor at t=${t.toFixed(2)} s` }, `${i}|float|${s.spec.id}`);
      }
      // frame-to-frame snaps (inside the shot)
      if (prevStates && prevCam && f > 1) {
        // position step relative to the framing distance, and turn rate of the view direction
        const dist = Math.max(0.5, prevCam.pos.distanceTo(prevCam.look));
        const jump = sc.cam.pos.distanceTo(prevCam.pos) / dist;
        const turn = (sc.cam.look.clone().sub(sc.cam.pos).normalize().angleTo(prevCam.look.clone().sub(prevCam.pos).normalize()) * 180) / Math.PI;
        const allowed = s3.camera?.move === 'shake' || s3.camera?.move === 'crashIn' || (s3.fx?.shake ?? 0) > 0;
        if ((jump > 0.12 || turn > 4.5) && !allowed) add({ sev: 'warn', shot: i, id: sid, t, check: 'snap', msg: `camera ${jump > 0.12 ? `jumps ${(jump * 100).toFixed(0)}% of its distance` : `turns ${turn.toFixed(1)}°`} in one frame at t=${t.toFixed(2)} s` }, `${i}|camsnap`);
        for (const s of live) {
          const p = prevStates[s.spec.id];
          if (!p) continue;
          const moved = Math.hypot(s.pos[0] - p.pos[0], s.pos[2] - p.pos[2]);
          const nearSwap = sc.swap && Math.abs(t - sc.swap.t) < 0.06;
          if (moved > 0.5 && !nearSwap) {
            add({ sev: 'warn', shot: i, id: sid, t, check: 'teleport', msg: `${s.spec.id} moves ${moved.toFixed(2)} m in one frame at t=${t.toFixed(2)} s (fine for a path jump, check it in the review frames)` }, `${i}|tele|${s.spec.id}|${f}`);
            events.push({ shot: i, id: sid, t, kind: 'jump', what: `${s.spec.id} moves ${moved.toFixed(1)} m` });
          }
          const pd = poseDelta(p, s);
          if (pd > 38 && !nearSwap) add({ sev: 'warn', shot: i, id: sid, t, check: 'snap', msg: `${s.spec.id}'s pose snaps ${pd.toFixed(0)}° in one frame at t=${t.toFixed(2)} s` }, `${i}|posesnap|${s.spec.id}`);
        }
      }
      for (const s of live) {
        const seen = inFrame(project(s.anchors.head, sc.cam, W, H), 0.0) || inFrame(project(s.anchors.hips, sc.cam, W, H), 0.0);
        const p = prevStates?.[s.spec.id];
        const moving = !!p && Math.hypot(s.pos[0] - p.pos[0], s.pos[2] - p.pos[2]) > 0.6 / fps;
        const h = (hidden[s.spec.id] ||= [{ moving: 0, lastSeen: -1, from: -1, to: -1 }])[0];
        if (seen) h.lastSeen = t;
        else if (moving) { h.moving += 1 / fps; if (h.from < 0) h.from = t; h.to = t; }
        if (seen && h.from >= 0 && h.moving > 1.0)
          add({ sev: 'warn', shot: i, id: sid, t: h.from, check: 'framing', msg: `${s.spec.id} moves off-screen for ${h.moving.toFixed(1)} s (t=${h.from.toFixed(2)}–${h.to.toFixed(2)}) before appearing — the viewer misses the action; pan/track the camera (camera.to + moveAt) or start them in frame` }, `${i}|hiddenmove|${s.spec.id}`);
      }
      prevStates = {};
      for (const s of live) prevStates[s.spec.id] = s;
      prevCam = sc.cam;
    }
    // something should be visible in a shot that has characters
    const mid = evalShot(ctx, ctx.dur * 0.6, cast, prev);
    if (mid.states.length && !mid.states.some(s => inFrame(project(s.anchors.head, mid.cam, W, H), 0.0)))
      add({ sev: 'warn', shot: i, id: sid, check: 'framing', msg: 'no character is visible at mid-shot' });
  });
  return { findings, events, flows, frames };
}

export function formatReport(r: AuditReport, slug: string) {
  const errs = r.findings.filter(f => f.sev === 'error'), warns = r.findings.filter(f => f.sev === 'warn');
  const lines = [`scene audit: ${slug} — ${r.frames} frames checked, ${errs.length} error(s), ${warns.length} warning(s), ${r.flows.filter(f => f.on).length} flowing moves`];
  for (const f of [...errs, ...warns]) lines.push(`${f.sev === 'error' ? 'ERROR' : 'warn '}  #${f.shot} ${f.id || ''}  [${f.check}]  ${f.msg}`);
  return lines.join('\n');
}

export { THREE };
