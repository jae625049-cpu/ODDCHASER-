/**
 * ODDCHASER Cinematic Director.
 *
 * This is a deterministic, scene-aware rules engine (not a hosted generative-AI call):
 * it translates narration context + authored actor role into non-repeating performance cues,
 * and solves camera placement against registered set geometry. It is deliberately local,
 * reproducible and credit-free so the same cut renders identically on GitHub Actions.
 */
import * as THREE from 'three';
import type { ActingRole, ActorInShot, CameraSpec, CharacterAction, Vec3 } from '../types';
import type { ActorState } from '../engine/actor';
import { POSES, FACES } from '../engine/rig';
import { project, type CamState } from '../engine/cam';
import type { CameraBlocker, SetDef } from '../sets';

export type NarrativeMood = 'urgent' | 'tender' | 'hopeful' | 'playful' | 'focused' | 'neutral';
export type DirectorCameraResult = { cam: CamState; adjusted: boolean; correction: number; blocker?: string; unresolved?: string };
export type CameraCorrectionPreference = { pos: THREE.Vector3; look: THREE.Vector3; fov: number };

const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const shotOrdinal = (id?: string) => Number(/(?:shot-|ep\d+-shot-)(\d+)/i.exec(id || '')?.[1] || 0);

export function inferNarrativeMood(text: string, set: string): NarrativeMood {
  const v = (text || '').toLowerCase();
  const has = (words: string[]) => words.some(w => v.includes(w));
  if (has(['generator running', 'lights came back', 'transfer complete', 'promise', 'safe', 'thank you', 'smiled'])) return 'hopeful';
  if (has(['held her hand', 'reassure', 'gently', 'kind', 'comfort', 'caring', 'remembered', 'help', 'care'])) return 'tender';
  if (set.toLowerCase().includes('hospital') || has(['emergency', 'frightened', 'fear', 'afraid', 'alive', 'struggling', 'couldn\'t wait', 'hospital'])) return 'urgent';
  if (has(['stupidest', 'lottery', 'doors lifted', 'strangers stared', 'rolled out'])) return 'playful';
  if (has(['balance', 'million', 'billion', 'transfer', 'choose', 'account', 'phone', 'screen'])) return 'focused';
  return 'neutral';
}

type Performance = { poses: string[]; faces: string[] };

type WorldActionProp = { type: string; pos?: Vec3 };

type NarratedActionMatch = {
  index: number;
  type: CharacterAction['type'];
  prop?: string;
  partnerTarget?: boolean;
};

const ACTION_PATTERNS: { type: CharacterAction['type']; re: RegExp; partnerTarget?: boolean }[] = [
  { type: 'walk', re: /\b(?:walk(?:s|ed|ing)?|step(?:s|ped|ping)\s+(?:into|toward|towards))\b/gi },
  { type: 'run', re: /\b(?:run(?:s|ning)?|ran|sprint(?:s|ed|ing)?)\b/gi },
  { type: 'sit', re: /\b(?:sit(?:s|ting)?|sat\s+down)\b/gi },
  { type: 'stand', re: /\b(?:stand(?:s|ing)?|stood\s+up)\b/gi },
  { type: 'reach', re: /\b(?:reach(?:es|ed|ing)?|stretch(?:es|ed|ing)\s+out)\b/gi },
  { type: 'pickup', re: /\b(?:pick(?:s|ed|ing)?\s+up|grab(?:s|bed|bing))\b/gi },
  { type: 'drink', re: /\b(?:drink(?:s|ing)?|drank|sip(?:s|ped|ping)?)\b/gi },
  { type: 'eat', re: /\b(?:eat(?:s|ing)?|ate|chew(?:s|ed|ing)?)\b/gi },
  { type: 'wave', re: /\b(?:wave(?:s|d)?|waving)\b/gi },
  { type: 'point', re: /\b(?:point(?:s|ed|ing)?)\b/gi },
  { type: 'handshake', re: /\b(?:shake(?:s|n)?\s+hands|shook\s+hands|handshake)\b/gi, partnerTarget: true },
  { type: 'give', re: /\b(?:give(?:s|n)?|gave|giving|hand(?:s|ed|ing)\s+over)\b/gi, partnerTarget: true },
  { type: 'receive', re: /\b(?:receive(?:s|d)?|receiving|accept(?:s|ed|ing)\s+(?:the|a|an)\s+gift)\b/gi, partnerTarget: true },
  { type: 'hug', re: /\b(?:hug(?:s|ged|ging)?)\b/gi, partnerTarget: true },
  { type: 'push', re: /\b(?:push(?:es|ed|ing)?)\b/gi, partnerTarget: true },
  { type: 'punch', re: /\b(?:punch(?:es|ed|ing)?)\b/gi, partnerTarget: true },
  { type: 'block', re: /\b(?:block(?:s|ed|ing)?)\b/gi, partnerTarget: true },
  { type: 'dodge', re: /\b(?:dodge(?:s|d)?|dodging)\b/gi, partnerTarget: true },
  { type: 'kick', re: /\b(?:kick(?:s|ed|ing)?)\b/gi, partnerTarget: true },
];

function propFromContext(text: string, index: number): string | undefined {
  const context = text.slice(Math.max(0, index - 44), Math.min(text.length, index + 88)).toLowerCase();
  if (/\b(?:cup|mug|glass)\b/.test(context)) return 'cup';
  if (/\b(?:phone|mobile|smartphone)\b/.test(context)) return 'phone';
  if (/\b(?:book|notebook|journal)\b/.test(context)) return 'book';
  if (/\b(?:sandwich|burger|meal|food)\b/.test(context)) return 'sandwich';
  if (/\b(?:bag|backpack)\b/.test(context)) return 'bag';
  if (/\b(?:ball)\b/.test(context)) return 'ball';
  if (/\b(?:letter|paper|document)\b/.test(context)) return 'paper';
  return undefined;
}

/**
 * Conservative narration-to-action compiler. It only emits actions for explicit physical verbs
 * and leaves manually-authored performance timelines untouched. Character travel still uses
 * authored path waypoints; these cues choose the acting/gait and hand/object behaviour.
 */
function actionDurationForPath(action: CharacterAction): number {
  return Math.max(0.42, Math.min(30, action.duration ?? (action.type === 'run' ? 0.8 : 1.0)));
}

/** Reuse the authored travel route and only change gait on segments that overlap an action beat. */
function applyActionGaitToPath(
  path: NonNullable<ActorInShot['path']> | undefined,
  actions: CharacterAction[],
): NonNullable<ActorInShot['path']> | undefined {
  if (!path?.length) return path;
  const movement = actions
    .filter(action => action.type === 'walk' || action.type === 'run')
    .slice().sort((a, b) => a.t - b.t);
  if (!movement.length) return path;

  let changed = false;
  const updated = path.map((point, index) => {
    const segmentStart = index === 0 ? 0 : path[index - 1].t;
    const action = movement.find(item =>
      item.t < point.t && item.t + actionDurationForPath(item) > segmentStart,
    );
    if (!action || point.gait === action.type) return point;
    changed = true;
    return { ...point, gait: action.type as 'walk' | 'run' };
  });
  return changed ? updated : path;
}

function propTargetInActorSpace(actor: ActorInShot, prop: WorldActionProp | undefined): Vec3 | undefined {
  if (!prop?.pos || !actor.pos) return undefined;
  const dx = prop.pos[0] - actor.pos[0];
  const dy = prop.pos[1] - actor.pos[1];
  const dz = prop.pos[2] - actor.pos[2];
  const yaw = (actor.rot ?? 0) * Math.PI / 180;
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  return [cs * dx - sn * dz, dy, sn * dx + cs * dz];
}

function matchingPropTarget(actor: ActorInShot, propType: string | undefined, props: WorldActionProp[]): Vec3 | undefined {
  if (!propType) return undefined;
  const candidates = props.filter(prop => prop.type === propType && prop.pos);
  candidates.sort((a, b) => {
    const distance = (prop: WorldActionProp) => Math.hypot(prop.pos![0] - (actor.pos?.[0] || 0), prop.pos![2] - (actor.pos?.[2] || 0));
    return distance(a) - distance(b);
  });
  return propTargetInActorSpace(actor, candidates[0]);
}

function narratedActionPlan(text: string, actors: ActorInShot[], duration: number, props: WorldActionProp[] = []): Map<string, CharacterAction[]> {
  const result = new Map<string, CharacterAction[]>();
  const source = text || '';
  if (!source.trim() || !actors.length) return result;

  const matches: NarratedActionMatch[] = [];
  for (const pattern of ACTION_PATTERNS) {
    for (const match of source.matchAll(pattern.re)) {
      if (match.index === undefined) continue;
      matches.push({
        index: match.index,
        type: pattern.type,
        prop: pattern.type === 'drink' ? 'cup' : pattern.type === 'eat' ? 'sandwich' : propFromContext(source, match.index),
        partnerTarget: pattern.partnerTarget,
      });
    }
  }
  matches.sort((a, b) => a.index - b.index);
  const unique = matches.filter((item, index) => index === 0 || item.type !== matches[index - 1].type || Math.abs(item.index - matches[index - 1].index) > 24);
  const actionBudget = Math.max(1, Math.min(5, Math.floor(Math.max(0.72, duration) / 0.72)));
  const selected = unique.slice(0, actionBudget);
  if (!selected.length) return result;

  const primary = actors.find(actor => actor.id === 'hero') || actors[0];
  const partner = actors.find(actor => actor.id !== primary.id);
  if (primary.acting?.mode === 'manual' || primary.performance?.length) return result;

  const actionDuration = Math.max(0.42, Math.min(1.45, duration / selected.length * 0.82));
  const spacing = duration / selected.length;
  const primaryActions: CharacterAction[] = [];
  const partnerActions: CharacterAction[] = [];

  selected.forEach((intent, index) => {
    const usesPartnerHandTarget = ['handshake', 'give', 'receive', 'hug', 'push', 'punch'].includes(intent.type);
    const propTarget = ['pickup', 'reach'].includes(intent.type)
      ? matchingPropTarget(primary, intent.prop, props)
      : undefined;
    const defaultReachTarget: Vec3 | undefined =
      propTarget ||
      (intent.type === 'pickup' ? [-0.22, 0.90, 0.30] :
      intent.type === 'receive' ? [-0.22, 1.02, 0.36] :
      undefined);
    const action: CharacterAction = {
      t: Math.max(0, Math.min(Math.max(0, duration - actionDuration), 0.04 + spacing * index)),
      type: intent.type,
      duration: actionDuration,
      hand: 'R',
      ...(intent.prop ? { prop: intent.prop } : {}),
      ...(defaultReachTarget ? { target: defaultReachTarget } : {}),
      ...(intent.partnerTarget && partner && usesPartnerHandTarget ? { targetActor: partner.id, targetAnchor: intent.type === 'handshake' ? 'handR' : 'chest' } : {}),
    };
    primaryActions.push(action);

    if (partner && intent.partnerTarget) {
      const reciprocalType: CharacterAction['type'] | undefined =
        intent.type === 'give' ? 'receive' :
        intent.type === 'receive' ? 'give' :
        intent.type === 'punch' || intent.type === 'kick' ? 'dodge' :
        intent.type === 'push' ? 'block' :
        intent.type === 'handshake' || intent.type === 'hug' ? intent.type : undefined;
      if (reciprocalType) {
        const reciprocal: CharacterAction = {
          t: action.t,
          type: reciprocalType,
          duration: actionDuration,
          hand: 'R',
          ...(intent.prop ? { prop: intent.prop } : {}),
          ...(reciprocalType === 'handshake' || reciprocalType === 'hug' ? { targetActor: primary.id, targetAnchor: reciprocalType === 'handshake' ? 'handR' : 'chest' } : {}),
        };
        partnerActions.push(reciprocal);
      }
    }
  });

  result.set(primary.id, primaryActions);
  if (partner && partnerActions.length && partner.acting?.mode !== 'manual' && !partner.performance?.length) {
    result.set(partner.id, partnerActions);
  }
  return result;
}
const PERFORMANCE: Record<ActingRole, Record<NarrativeMood, Performance>> = {
  hero: {
    urgent: { poses:['thinking','reach','focus','thinking'], faces:['worried','sad','determined','worried'] },
    tender: { poses:['sitThink','relaxed','sitThink','reach'], faces:['tired','confused','smile','happy'] },
    hopeful: { poses:['thinking','relaxed','holdOut','relaxed'], faces:['worried','surprised','smile','happy'] },
    playful: { poses:['thinking','shrug','relaxed','point'], faces:['surprised','confused','smirk','happy'] },
    focused: { poses:['phone','thinking','focus','phone'], faces:['focused','worried','determined','focused'] },
    neutral: { poses:['relaxed','thinking','relaxed','sitThink'], faces:['neutral','confused','neutral','smile'] },
  },
  merchant: {
    urgent: { poses:['explain','reach','holdOut','focus','relaxed','point'], faces:['worried','focused','worried','determined','neutral','focused'] },
    tender: { poses:['wave','reach','explain','relaxed','holdOut','wave'], faces:['smile','happy','smile','happy','smile','neutral'] },
    hopeful: { poses:['wave','reach','relaxed','explain','holdOut','wave'], faces:['happy','smile','happy','smile','happy','smile'] },
    playful: { poses:['wave','shrug','reach','relaxed','point','explain'], faces:['happy','smirk','smile','happy','smirk','happy'] },
    focused: { poses:['reach','explain','holdOut','point','focus','relaxed'], faces:['focused','smile','neutral','focused','determined','focused'] },
    neutral: { poses:['relaxed','wave','reach','explain','holdOut','point'], faces:['smile','neutral','smile','neutral','focused','smile'] },
  },
  parent: {
    urgent: { poses:['thinking','reach','sad','holdOut','focus','relaxed'], faces:['worried','sad','worried','confused','determined','worried'] },
    tender: { poses:['thinking','reach','explain','relaxed','holdOut','thinking'], faces:['worried','sad','smile','worried','smile','worried'] },
    hopeful: { poses:['reach','relaxed','explain','thinking'], faces:['worried','surprised','smile','happy'] },
    playful: { poses:['thinking','shrug','relaxed','thinking'], faces:['confused','neutral','smile','neutral'] },
    focused: { poses:['thinking','explain','focus','thinking'], faces:['worried','focused','determined','focused'] },
    neutral: { poses:['thinking','relaxed','explain','holdOut','focus','thinking'], faces:['neutral','worried','neutral','confused','focused','worried'] },
  },
  medical: {
    urgent: { poses:['focus','typing','reach','explain','holdOut','focus'], faces:['focused','worried','focused','determined','focused','worried'] },
    tender: { poses:['reach','explain','relaxed','reach'], faces:['worried','focused','smile','focused'] },
    hopeful: { poses:['typing','relaxed','explain','reach'], faces:['focused','surprised','smile','focused'] },
    playful: { poses:['typing','explain','relaxed','typing'], faces:['focused','neutral','smile','focused'] },
    focused: { poses:['typing','focus','reach','typing'], faces:['focused','focused','determined','focused'] },
    neutral: { poses:['typing','relaxed','focus','typing'], faces:['focused','neutral','focused','neutral'] },
  },
  'patient-child': {
    urgent: { poses:['sitSlump','sitThink','sit','sitThink'], faces:['tired','worried','sad','tired'] },
    tender: { poses:['sitThink','sit','sitThink','sitSlump'], faces:['tired','sad','smile','happy'] },
    hopeful: { poses:['sit','sitThink','sit','sitThink'], faces:['sad','surprised','smile','happy'] },
    playful: { poses:['sitThink','sit','sitThink','sit'], faces:['confused','smile','happy','smile'] },
    focused: { poses:['sitThink','sit','sitSlump','sitThink'], faces:['tired','worried','focused','tired'] },
    neutral: { poses:['sit','sitThink','sit','sitSlump'], faces:['tired','neutral','tired','worried'] },
  },
  'hospital-staff': {
    urgent: { poses:['focus','reach','typing','explain'], faces:['focused','worried','focused','determined'] },
    tender: { poses:['reach','explain','focus','relaxed'], faces:['focused','worried','smile','focused'] },
    hopeful: { poses:['typing','relaxed','explain','reach'], faces:['focused','surprised','happy','smile'] },
    playful: { poses:['focus','relaxed','explain','focus'], faces:['focused','neutral','smile','focused'] },
    focused: { poses:['typing','focus','reach','typing'], faces:['focused','focused','determined','focused'] },
    neutral: { poses:['focus','typing','relaxed','explain','holdOut','focus'], faces:['focused','neutral','focused','neutral','determined','focused'] },
  },
  bystander: {
    urgent: { poses:['lookAround','thinking','relaxed','lookAround'].map(p => p === 'lookAround' ? 'thinking' : p), faces:['worried','confused','worried','neutral'] },
    tender: { poses:['relaxed','thinking','relaxed','wave'], faces:['neutral','smile','happy','smile'] },
    hopeful: { poses:['relaxed','wave','relaxed','cheer'], faces:['neutral','surprised','smile','happy'] },
    playful: { poses:['wave','shrug','relaxed','wave'], faces:['happy','confused','smile','happy'] },
    focused: { poses:['thinking','focus','relaxed','thinking'], faces:['neutral','focused','neutral','confused'] },
    neutral: { poses:['relaxed','thinking','wave','relaxed'], faces:['neutral','confused','neutral','smile'] },
  },
  customer: {
    urgent: { poses:['thinking','reach','relaxed','thinking'], faces:['worried','focused','worried','neutral'] },
    tender: { poses:['sitThink','relaxed','sitThink','reach'], faces:['tired','smile','happy','smile'] },
    hopeful: { poses:['relaxed','wave','thinking','relaxed'], faces:['neutral','surprised','smile','happy'] },
    playful: { poses:['thinking','shrug','relaxed','wave'], faces:['confused','smirk','smile','happy'] },
    focused: { poses:['thinking','phone','focus','thinking'], faces:['focused','worried','determined','focused'] },
    neutral: { poses:['relaxed','thinking','relaxed','wave'], faces:['neutral','confused','neutral','smile'] },
  },
};

/**
 * Build a restrained, shot-duration-aware acting plan.
 * Authored body/face keyframes always win. Automatic acting is only a fallback for channels
 * that have no authored keys, so it cannot replace a hand-held prop action, a sit/stand beat,
 * a path, or a carefully timed expression written in episode.json.
 */
export function directActorPerformance(
  shot: { id?: string; set: string; vo?: string; props?: WorldActionProp[] },
  actors: ActorInShot[],
  duration = 3.0,
): ActorInShot[] {
  const ordinal = shotOrdinal(shot.id);
  const shotDuration = Number.isFinite(duration) && duration > 0 ? duration : 3.0;
  const mood = inferNarrativeMood(shot.vo || '', shot.set);
  const actionPlan = narratedActionPlan(shot.vo || '', actors, shotDuration, shot.props || []);
  const stagedActors = actors.map(actor => {
    const actions = actor.performance?.length ? actor.performance : actionPlan.get(actor.id);
    const actionPath = actions?.length ? applyActionGaitToPath(actor.path, actions) : actor.path;
    const staged = actionPath !== actor.path ? { ...actor, path: actionPath } : actor;
    if (staged.performance?.length || actor.acting?.mode === 'manual') return staged;
    return actions?.length ? { ...staged, performance: actions } : staged;
  });
  return stagedActors.map(actor => {
    if (!actor.acting || actor.acting.mode === 'manual') return actor;
    const rawPlan = PERFORMANCE[actor.acting.role]?.[mood] || PERFORMANCE.bystander.neutral;
    const safePoses = [...new Set(rawPlan.poses.filter(name => Boolean(POSES[name])))];
    const safeFaces = [...new Set(rawPlan.faces.filter(name => Boolean(FACES[name])))];
    if (!safePoses.length || !safeFaces.length) return actor;

    // Cycling by stable shot ordinal guarantees that same-mood adjacent shots do not start
    // with the same authored beat. Unlike independent per-shot hashes, the sequence cannot
    // accidentally repeat because two unrelated hashes happen to land on the same slot.
    const roleSeed = hash(`${actor.id}:${actor.acting.role}:${mood}`);
    const slot = (roleSeed + ordinal) % safePoses.length;
    const faceSlot = (roleSeed + ordinal) % safeFaces.length;
    const intensity = actor.acting.intensity || 'natural';
    const blend = intensity === 'subtle' ? 0.72 : intensity === 'expressive' ? 0.42 : 0.56;

    // Do not replace authored pose tracks. Props, contact, paths, furniture support and
    // face-only directives also lock the body channel even when no pose key array is present.
    const hasAuthoredBodyKeys = Boolean(actor.poses?.length);
    const bodyLocked = Boolean(
      actor.acting.faceOnly || hasAuthoredBodyKeys || actor.support || actor.path?.length || actor.hold || actor.performance?.length || actor.contact,
    );
    const basePose = actor.pose ?? (bodyLocked ? undefined : safePoses[slot]);
    let generatedPoses: ActorInShot['poses'];
    if (bodyLocked || hasAuthoredBodyKeys) {
      generatedPoses = actor.poses;
    } else {
      // One deliberate change for short shots, two for longer ones. Fixed three-beat acting
      // on every 2–3 second shot created busy, repetitive movement in the earlier director.
      const beats = shotDuration >= 4.25 ? 2 : 1;
      const beatTimes = beats === 2 ? [shotDuration * 0.34, shotDuration * 0.72] : [shotDuration * 0.56];
      generatedPoses = beatTimes.map((at, index) => ({
        t: Math.max(0.16, Math.min(shotDuration - 0.12, at)),
        pose: safePoses[(slot + index + 1) % safePoses.length],
        blend: blend + (index ? 0.04 : 0),
      })).filter(key => key.t > 0 && key.t < shotDuration);
      // A one-pose library should not manufacture a redundant pose transition.
      if (safePoses.length < 2) generatedPoses = undefined;
    }

    const authoredFaceKeys = Boolean(actor.faces?.length);
    const baseFace = actor.face ?? safeFaces[faceSlot];
    const generatedFaces = authoredFaceKeys ? actor.faces : [
      { t: 0.08, face: safeFaces[faceSlot], blend: 0.42 },
      ...(shotDuration >= 2.1 ? [{
        t: Math.min(shotDuration - 0.15, shotDuration * 0.68),
        face: safeFaces[(faceSlot + 1) % safeFaces.length],
        blend: 0.62,
      }] : []),
    ];

    return {
      ...actor,
      ...(basePose ? { pose: basePose } : {}),
      ...(generatedPoses ? { poses: generatedPoses } : {}),
      ...(baseFace ? { face: baseFace } : {}),
      ...(generatedFaces ? { faces: generatedFaces } : {}),
    };
  });
}

function insideExpanded(p: THREE.Vector3, b: CameraBlocker, radius: number): boolean {
  const x = b.halfExtents[0] + radius + (b.padding || 0);
  const y = b.halfExtents[1] + radius + (b.padding || 0);
  const z = b.halfExtents[2] + radius + (b.padding || 0);
  return Math.abs(p.x - b.center[0]) < x && Math.abs(p.y - b.center[1]) < y && Math.abs(p.z - b.center[2]) < z;
}

function inRoom(p: THREE.Vector3, room?: SetDef['room'], margin = 0.18): boolean {
  if (!room) return true;
  return p.x >= room.min[0] + margin && p.x <= room.max[0] - margin &&
    p.y >= room.min[1] + margin && p.y <= room.max[1] - margin &&
    p.z >= room.min[2] + margin && p.z <= room.max[2] - margin;
}

function cameraCandidate(base: CamState, yawOffset: number, radiusScale: number, heightOffset: number, lookOffset = new THREE.Vector3()): CamState {
  const look = base.look.clone().add(lookOffset);
  const offset = base.pos.clone().sub(base.look);
  const r = Math.max(0.4, offset.length() * radiusScale);
  const yaw = Math.atan2(offset.x, offset.z) + THREE.MathUtils.degToRad(yawOffset);
  const pitch = Math.asin(THREE.MathUtils.clamp(offset.y / Math.max(1e-4, offset.length()), -0.95, 0.95));
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  return { ...base, look, pos: look.clone().addScaledVector(dir, r).add(new THREE.Vector3(0, heightOffset, 0)) };
}

function segmentHitsBox(a: THREE.Vector3, b: THREE.Vector3, box: CameraBlocker, radius: number): boolean {
  const min = [box.center[0] - box.halfExtents[0] - radius - (box.padding || 0), box.center[1] - box.halfExtents[1] - radius - (box.padding || 0), box.center[2] - box.halfExtents[2] - radius - (box.padding || 0)];
  const max = [box.center[0] + box.halfExtents[0] + radius + (box.padding || 0), box.center[1] + box.halfExtents[1] + radius + (box.padding || 0), box.center[2] + box.halfExtents[2] + radius + (box.padding || 0)];
  const d = b.clone().sub(a);
  let lo = 0, hi = 0.90; // ignore the final 10% near the intended subject/look point
  for (let axis = 0; axis < 3; axis++) {
    const av = a.getComponent(axis), dv = d.getComponent(axis);
    if (Math.abs(dv) < 1e-8) { if (av < min[axis] || av > max[axis]) return false; continue; }
    let t0 = (min[axis] - av) / dv, t1 = (max[axis] - av) / dv;
    if (t0 > t1) [t0, t1] = [t1, t0];
    lo = Math.max(lo, t0); hi = Math.min(hi, t1);
    if (lo > hi) return false;
  }
  return hi >= Math.max(lo, 0.025) && lo <= 0.90;
}

function framePenalty(cam: CamState, states: Record<string, ActorState>, spec?: CameraSpec): number {
  if (Array.isArray(spec?.target) && typeof spec.target[0] === 'number') return 0; // point-of-interest / insert shot
  // An explicitly authored lens (pos+look, or a keyframed path) is a deliberate composition, e.g. a pan that
  // leaves the hero to reveal something. Subject-safe-frame must not override it; collision blockers still apply.
  if ((spec?.pos && spec?.look) || spec?.path?.length) return 0;
  const requested = Array.isArray(spec?.target) ? spec!.target.filter((x): x is string => typeof x === 'string') : typeof spec?.target === 'string' ? [spec.target] : [];
  const targets: ActorState[] = requested.length
    ? requested.map(id => states[id]).filter((state): state is ActorState => Boolean(state))
    : Object.values(states).slice(0, 1);
  if (!targets.length) return 0;
  let penalty = 0;
  const fullBody = spec?.shot === 'full' || spec?.shot === 'wide' || spec?.shot === 'establishing';
  for (const actor of targets) {
    const points = [actor.anchors.head];
    if (fullBody) points.push(actor.anchors.feet);
    for (const point of points) {
      const q = project(point, cam, 1920, 1080);
      if (!q.visible) { penalty += 1000; continue; }
      const mx = 92, my = 78;
      const overX = Math.max(0, mx - q.x, q.x - (1920 - mx));
      const overY = Math.max(0, my - q.y, q.y - (1080 - my));
      penalty += Math.hypot(overX, overY) * 0.55;
    }
  }
  return penalty;
}

const blockerCache = new WeakMap<SetDef, CameraBlocker[]>();
function blockersFor(def: SetDef): CameraBlocker[] {
  const cached = blockerCache.get(def);
  if (cached) return cached;
  const blockers: CameraBlocker[] = [
    ...(def.cameraBlockers || []),
    ...Object.entries(def.furniture || {}).map(([id, zone]) => ({
      id: `furniture-${id}`,
      center: zone.center,
      halfExtents: zone.halfExtents,
      padding: 0.10,
    })),
  ];
  blockerCache.set(def, blockers);
  return blockers;
}

/**
 * Deterministic camera director: searches obstacle-free camera positions and scores head/feet
 * safe margins. It rejects both a lens located inside furniture and a sight-line passing through
 * a registered obstacle. It uses no network/model calls and has no per-render credit cost.
 */
export function directCameraPlacement(base: CamState, def: SetDef, states: Record<string, ActorState> = {}, spec?: CameraSpec, preference?: CameraCorrectionPreference, allowSoftFrameOverflow = false): DirectorCameraResult {
  const blockers = blockersFor(def);
  const radius = 0.24;
  // Furniture that physically contains the subject (the sofa a character sits on, the table a diner sits at) can never
  // be "between" the lens and the subject. V4 treated it as an occluder, which relocated the lens to ~0.3 m from the
  // head on 22 of 105 Episode 001 shots (see ODDCHASER_COMPLETE_ENGINE_AUDIT.md §3). The lens itself still may not enter it.
  const subjectPoints = [base.look, ...Object.values(states).slice(0, 6).flatMap(st => [st.anchors.head, st.anchors.feet])];
  const containsSubject = (b: CameraBlocker) => subjectPoints.some(pt => insideExpanded(pt, b, 0.35));
  const sightBlockers = blockers.filter(b => !containsSubject(b));
  const baseDistance = base.pos.distanceTo(base.look);
  const tightShot = spec?.shot === 'close' || spec?.shot === 'xclose' || spec?.shot === 'insert' || Boolean(spec?.dist && spec.dist < 1.4);
  const bad = (c: CamState) => {
    if (!inRoom(c.pos, def.room)) return 'room-boundary';
    const occupied = blockers.find(b => insideExpanded(c.pos, b, radius));
    if (occupied) return occupied.id;
    // The lens must never enter a character's head, regardless of shot size. Tight coverage
    // may approach the subject, but it may not cross this actor-specific exclusion volume.
    const headBlocker = Object.values(states).find(st =>
      c.pos.distanceTo(st.anchors.head) < Math.max(0.48 * st.scale, 0.48),
    );
    if (headBlocker) return `actor-head:${headBlocker.spec.id}`;
    // never let "avoid the obstacle" collapse a medium/wide/full shot into a lens-on-the-face shot
    if (!tightShot && c.pos.distanceTo(c.look) < Math.max(Math.min(1.1, baseDistance * 0.9), baseDistance * 0.7)) return 'lens-too-close-to-subject';
    const sightBlocker = sightBlockers.find(b => segmentHitsBox(c.pos, c.look, b, 0.10));
    return sightBlocker ? `${sightBlocker.id}:sightline` : undefined;
  };
  const initialBlocker = bad(base);
  const initialFramePenalty = framePenalty(base, states, spec);
  if (!initialBlocker && (initialFramePenalty < 0.5 || allowSoftFrameOverflow)) return { cam: base, adjusted: false, correction: 0 };

  // A coarse deterministic search is enough to find a safe alternate view. The original
  // 450-candidate grid was unnecessarily expensive when evaluated on every rendered frame.
  const yawOffsets = [0, -9, 9, -18, 18, -36, 36, -58, 58, -80, 80];
  // Full-body coverage needs a wider deterministic search. A lower look point moves the
  // complete actor silhouette upward in frame; larger radii create breathing room without
  // changing the actor's scale or identity.
  const fullBody = spec?.shot === 'full' || spec?.shot === 'wide' || spec?.shot === 'establishing';
  const multiSubject = Array.isArray(spec?.target) && spec.target.length > 1 && typeof spec.target[0] === 'string';
  // Two-shots need more room than a solo medium: if the first lens doesn't contain every
  // requested head, search progressively farther on the same camera axis before changing
  // the angle. This keeps the authored pair together instead of silently cropping one actor.
  const radii = fullBody
    ? [1.0, 1.18, 1.42, 1.75, 2.05, 2.4, 2.8]
    : multiSubject
      ? [1.0, 1.18, 1.42, 1.75, 2.15, 2.6, 3.2, 4.0, 5.0]
      : [1.0, 1.18, 1.42, 1.75];
  const heights = fullBody ? [0, 0.18, -0.18, -0.35] : [0, 0.18, -0.18];
  const lookOffsets = fullBody
    ? [-0.65, -0.45, -0.25, 0, 0.12].map(y => new THREE.Vector3(0, y, 0))
    : [new THREE.Vector3(), new THREE.Vector3(0, 0.12, 0)];
  let best: { cam: CamState; score: number; framePenalty: number } | undefined;
  for (const yaw of yawOffsets) for (const rs of radii) for (const dy of heights) for (const lookOffset of lookOffsets) {
    const candidate = cameraCandidate(base, yaw, rs, dy, lookOffset);
    if (bad(candidate)) continue;
    const shift = candidate.pos.distanceTo(base.pos);
    const lookShift = candidate.look.distanceTo(base.look);
    const compositionPenalty = framePenalty(candidate, states, spec);
    // A multi-character target is a contractual composition: never accept a reframe that
    // still crops one of the named actors. If no candidate can do it, leave an explicit QC
    // blocker instead of passing a visually broken shot.
    if (multiSubject && compositionPenalty >= 0.5) continue;
    // Prioritize a complete head-to-feet safe frame over a marginally smaller camera correction.
    // When the camera is moving through a hazard, preserve the previous frame's world-space
    // avoidance offset. Without this temporal cost, symmetric candidates can alternate sides
    // as the base camera crosses the obstacle centre, producing visible lens snaps.
    const correctionPos = candidate.pos.clone().sub(base.pos);
    const correctionLook = candidate.look.clone().sub(base.look);
    const continuityPenalty = preference
      ? correctionPos.distanceTo(preference.pos) * 48.0
        + correctionLook.distanceTo(preference.look) * 20.0
        + Math.abs((candidate.fov - base.fov) - preference.fov) * 6.0
      : 0;
    const score = shift + lookShift * 0.75 + Math.abs(yaw) * 0.003 + Math.abs(rs - 1) * 1.2 + compositionPenalty * 4 + continuityPenalty;
    if (!best || score < best.score) best = { cam: candidate, score, framePenalty: compositionPenalty };
  }
  // Preserve the preceding frame's exact world-space correction as a first-class candidate.
  // The discrete yaw/radius grid alone can change radius bands in one frame even when the prior
  // lane is still clear. Rebase the prior correction on this frame's raw lens and subject it to
  // every normal safety/composition test before considering it.
  if (preference) {
    const preferred: CamState = {
      ...base,
      pos: base.pos.clone().add(preference.pos),
      look: base.look.clone().add(preference.look),
      fov: base.fov + preference.fov,
    };
    const preferredBlocker = bad(preferred);
    const preferredPenalty = framePenalty(preferred, states, spec);
    if (!preferredBlocker && (!multiSubject || preferredPenalty < 0.5)) {
      const shift = preferred.pos.distanceTo(base.pos);
      const lookShift = preferred.look.distanceTo(base.look);
      const score = shift + lookShift * 0.75 + preferredPenalty * 4;
      if (!best || score < best.score) best = { cam: preferred, score, framePenalty: preferredPenalty };
    }
  }
  if (best) return {
    cam: best.cam,
    adjusted: true,
    correction: best.cam.pos.distanceTo(base.pos),
    blocker: initialBlocker || (initialFramePenalty >= 0.5 ? 'subject-safe-frame' : undefined),
    unresolved: best.framePenalty >= 999 ? 'subject-out-of-frame-after-reframe' : undefined,
  };

  // Last resort: use a centered, wider, raised view at the edge of the room rather than leave the
  // camera inside geometry. The unresolved blocker is returned so full QC can reject the shot.
  const fallback = base.pos.clone();
  let attempts = 0;
  while (attempts++ < 64 && bad({ ...base, pos: fallback })) {
    fallback.lerp(base.look, 0.045);
    fallback.y += 0.035;
  }
  const safe = { ...base, pos: fallback, fov: Math.max(base.fov, 38) };
  return { cam: safe, adjusted: true, correction: safe.pos.distanceTo(base.pos), blocker: initialBlocker, unresolved: bad(safe) || 'safe-frame-search-exhausted' };
}

/**
 * Small, collision-aware staging correction for static blocking. It only nudges actors whose
 * authored roots overlap; it never changes paths, furniture-supported sitters or contact beats.
 * Corrections are capped so the story blocking remains authored, not rewritten by automation.
 */
export function directActorStaging(actors: ActorInShot[], def: SetDef): { actors: ActorInShot[]; unresolved: { a: string; b: string; distance: number }[] } {
  const out = actors.map(a => ({ ...a, ...(Array.isArray(a.pos) ? { pos: [...a.pos] as Vec3 } : {}) }));
  const room = def.room;
  const usable = (p: Vec3, actor: ActorInShot) => {
    const v = new THREE.Vector3(...p);
    if (!inRoom(v, room, 0.22)) return false;
    for (const [id, z] of Object.entries(def.furniture || {})) {
      if (actor.support?.furnitureId === id) continue;
      if (!['chair','sofa','aircraft-seat','bed','table'].includes(z.kind)) continue;
      if (Math.abs(p[0] - z.center[0]) < z.halfExtents[0] + 0.12 && Math.abs(p[2] - z.center[2]) < z.halfExtents[2] + 0.12) return false;
    }
    return true;
  };
  // First resolve authored standing roots that accidentally start inside a registered seat/table/bed.
  // Choose the nearest clear point among eight compass directions; supported sitters are exempt.
  for (const actor of out) {
    if (actor.support || actor.path?.length || !Array.isArray(actor.pos)) continue;
    const start = actor.pos as Vec3;
    let current = start;
    for (const [id, z] of Object.entries(def.furniture || {})) {
      if (!['chair','sofa','aircraft-seat','bed','table'].includes(z.kind)) continue;
      const inside = Math.abs(current[0] - z.center[0]) < z.halfExtents[0] + 0.10 && Math.abs(current[2] - z.center[2]) < z.halfExtents[2] + 0.10;
      if (!inside) continue;
      const reach = Math.max(z.halfExtents[0], z.halfExtents[2]) + 0.42;
      const directions: [number, number][] = [[1,0],[-1,0],[0,1],[0,-1],[0.707,0.707],[-0.707,0.707],[0.707,-0.707],[-0.707,-0.707]];
      const candidates = directions.map(([dx,dz]) => [z.center[0] + dx * (reach + 0.12), current[1], z.center[2] + dz * (reach + 0.12)] as Vec3).filter(q=>usable(q,actor));
      if (candidates.length) current = candidates.sort((a,b)=>Math.hypot(a[0]-start[0],a[2]-start[2])-Math.hypot(b[0]-start[0],b[2]-start[2]))[0];
    }
    actor.pos = current;
  }
  for (let pass = 0; pass < 5; pass++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i], b = out[j];
      if (a.contact || b.contact || a.support || b.support || a.path?.length || b.path?.length || !Array.isArray(a.pos) || !Array.isArray(b.pos)) continue;
      const ap = a.pos as Vec3, bp = b.pos as Vec3;
      let dx = ap[0] - bp[0], dz = ap[2] - bp[2];
      let d = Math.hypot(dx, dz);
      const min = ((a.scale || 1) + (b.scale || 1)) * 0.21 + 0.055;
      if (d >= min) continue;
      if (d < 1e-5) { const angle = ((hash(`${a.id}:${b.id}`) % 360) * Math.PI) / 180; dx = Math.cos(angle); dz = Math.sin(angle); d = 1; }
      const push = Math.min(0.24, (min - d + 0.025) * 0.5);
      const ux = dx / d, uz = dz / d;
      const nextA: Vec3 = [ap[0] + ux * push, ap[1], ap[2] + uz * push];
      const nextB: Vec3 = [bp[0] - ux * push, bp[1], bp[2] - uz * push];
      const safeA = usable(nextA, a), safeB = usable(nextB, b);
      if (safeA && safeB) { a.pos = nextA; b.pos = nextB; moved = true; }
      else if (safeA) { a.pos = [ap[0] + ux * Math.min(0.24, push * 2), ap[1], ap[2] + uz * Math.min(0.24, push * 2)]; moved = true; }
      else if (safeB) { b.pos = [bp[0] - ux * Math.min(0.24, push * 2), bp[1], bp[2] - uz * Math.min(0.24, push * 2)]; moved = true; }
    }
    if (!moved) break;
  }
  return { actors: out, unresolved: actorRootCollisions(out, def) };
}

/** Static actor blocking audit used by preflight and diagnostics. */
export function actorRootCollisions(actors: ActorInShot[], def: SetDef): { a: string; b: string; distance: number }[] {
  const result: { a: string; b: string; distance: number }[] = [];
  for (let i = 0; i < actors.length; i++) for (let j = i + 1; j < actors.length; j++) {
    const a = actors[i], b = actors[j];
    if (a.contact || b.contact || a.support || b.support || !Array.isArray(a.pos) || !Array.isArray(b.pos)) continue;
    const d = Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]);
    const min = ((a.scale || 1) + (b.scale || 1)) * 0.19;
    if (d < min) result.push({ a: a.id, b: b.id, distance: d });
  }
  return result;
}
