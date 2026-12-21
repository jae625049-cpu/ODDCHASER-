// Turns episode.json shapes into engine shapes: set marks → coordinates, cast merge.
import { CAST } from '../cast';
import { completeWardrobe } from '../engine/wardrobe';
import { SETS } from '../sets';
import type { ActorInShot, CastMember, Episode, EpisodeActor, Place, Vec3 } from '../types';

/**
 * Splits a place string into its mark name and offset string. Shared by `place()` and the validator so the two can
 * never disagree (they did in V4: the validator rejected "bedB-0.95,0,0.0", which the resolver accepted, so
 * Episode 001 failed calculateMetadata and could not render at all).
 */
export function splitPlace(p: string, marks: Record<string, unknown>): { name: string; off?: string } {
  let [name, off] = p.split('+');
  name = name.trim();
  // "bedB-0.95,0,0.0" = mark plus a negatively signed offset (same meaning as "bedB+-0.95,0,0.0").
  if (off === undefined && !marks[name]) {
    const m = /^([A-Za-z_]\w*)\s*(-\d.*)$/.exec(name);
    if (m && marks[m[1]]) return { name: m[1], off: m[2] };
  }
  return { name, off };
}

/** "desk" → the mark; "desk+0.5,0,1" → mark plus offset; [x,y,z] passes through. */
export function place(p: Place | undefined, set: string, fallback: Vec3 = [0, 0, 0]): Vec3 {
  if (p === undefined) return fallback;
  if (Array.isArray(p)) return p;
  const marks = SETS[set]?.marks || {};
  const { name, off } = splitPlace(p, marks);
  const base = marks[name];
  if (!base) {
    console.warn(`unknown mark "${name}" in set "${set}"`);
    return fallback;
  }
  if (!off) return base;
  const o = off.split(',').map(Number);
  return [base[0] + (o[0] || 0), base[1] + (o[1] || 0), base[2] + (o[2] || 0)];
}

export function resolveActor(a: EpisodeActor, set: string): ActorInShot {
  const look = a.look;
  const furniture = a.support?.furnitureId ? SETS[set]?.furniture?.[a.support.furnitureId] : undefined;
  const support = a.support ? {
    ...a.support,
    kind: a.support.kind ?? (furniture && furniture.kind !== 'table' ? furniture.kind : undefined),
    seatHeight: a.support.seatHeight ?? furniture?.seatHeight,
    exit: a.support.exit ?? furniture?.exit,
  } : undefined;
  return {
    ...a,
    pos: place(a.pos, set, SETS[set]?.marks.center || [0, 0, 0]),
    path: a.path?.map(w => ({ ...w, pos: place(w.pos, set) })),
    look: look === undefined || look === 'camera' ? look : typeof look === 'string' && !SETS[set]?.marks[splitPlace(look, SETS[set]?.marks || {}).name] ? look : place(look as Place, set),
    ...(support ? { support } : {}),
  } as ActorInShot;
}

export function castOf(ep: Episode): Record<string, CastMember> {
  const overrides = ep.cast || {};
  const ids = new Set([...Object.keys(CAST), ...Object.keys(overrides)]);
  return Object.fromEntries(
    [...ids].map((id) => [id, completeWardrobe(id, CAST[id], overrides[id])]),
  );
}
