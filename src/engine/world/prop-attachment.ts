import type { Vec3 } from '../../types';

export type HandAttachmentKey = {
  t: number;
  id: string;
  hand?: 'L' | 'R';
  offset?: Vec3;
};

type Point3 = { x: number; y: number; z: number };
export type HandAttachableActor = {
  rot: number;
  anchors: { handL: Point3; handR: Point3 };
};

export type HandAttachmentResult = {
  actorId: string;
  hand: 'L' | 'R';
  pos: Vec3;
  rot: number;
};

/**
 * Resolve a prop's current hand holder from a deterministic, shot-relative timeline.
 * Offsets are expressed in the holder's local coordinate system and rotated into world space.
 * A missing holder or a time before the first key returns undefined so the prop remains at its
 * authored fallback position instead of teleporting to the origin.
 */
export function resolveHandAttachment(
  keys: readonly HandAttachmentKey[],
  time: number,
  actors: Record<string, HandAttachableActor | undefined>,
): HandAttachmentResult | undefined {
  if (!Number.isFinite(time) || !keys.length) return undefined;
  const ordered = keys
    .filter(k => Number.isFinite(k.t) && k.t >= 0 && Boolean(k.id))
    .slice()
    .sort((a, b) => a.t - b.t);
  if (!ordered.length) return undefined;
  const active = ordered.filter(k => k.t <= time).at(-1);
  if (!active) return undefined;

  const actor = actors[active.id];
  if (!actor) return undefined;
  const hand: 'L' | 'R' = active.hand === 'L' ? 'L' : 'R';
  const anchor = hand === 'L' ? actor.anchors.handL : actor.anchors.handR;
  if (![anchor.x, anchor.y, anchor.z].every(Number.isFinite)) return undefined;

  const yaw = Number.isFinite(actor.rot) ? actor.rot : 0;
  const radians = yaw * Math.PI / 180;
  const offset = active.offset || [0, 0, 0];
  const ox = offset[0] * Math.cos(radians) + offset[2] * Math.sin(radians);
  const oz = -offset[0] * Math.sin(radians) + offset[2] * Math.cos(radians);

  return {
    actorId: active.id,
    hand,
    pos: [anchor.x + ox, anchor.y + offset[1], anchor.z + oz],
    rot: yaw,
  };
}
