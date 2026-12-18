import type { CameraSpec, Shot } from '../types';

export type CameraMove = Exclude<NonNullable<CameraSpec['move']>, 'auto'>;

const MOVE_BANK: Record<string, CameraMove[]> = {
  establishing: ['craneUp', 'pullOut', 'truckL', 'truckR', 'orbitL', 'orbitR', 'drift'],
  wide: ['craneUp', 'pullOut', 'truckL', 'truckR', 'orbitL', 'orbitR', 'track', 'drift'],
  full: ['track', 'craneUp', 'pullOut', 'truckL', 'truckR', 'orbitL', 'orbitR', 'drift'],
  medium: ['pushIn', 'pullOut', 'track', 'truckL', 'truckR', 'orbitL', 'orbitR', 'drift'],
  close: ['pushIn', 'crashIn', 'truckL', 'truckR', 'orbitL', 'orbitR', 'drift'],
  xclose: ['pushIn', 'crashIn', 'orbitL', 'orbitR', 'truckL', 'drift'],
  insert: ['pushIn', 'crashIn', 'drift', 'craneDown'],
};

/** Stable hash: the same episode JSON always yields the same camera plan. */
function stableHash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Pick a restrained, shot-size-aware move for `move: "auto"`.
 * It is deterministic (safe for frame-by-frame rendering), avoids a consecutive repeat,
 * and leaves explicitly authored camera moves untouched.
 */
export function chooseCameraMove(
  shotId: string,
  shotSize: CameraSpec['shot'] = 'medium',
  actorCount = 1,
  previousMove?: string,
): CameraMove {
  const key = shotSize || 'medium';
  const bank = [...(MOVE_BANK[key] || MOVE_BANK.medium)];
  // Group shots benefit from lateral/orbital coverage; inserts should remain restrained.
  if (actorCount >= 3 && (key === 'wide' || key === 'establishing')) {
    bank.unshift('orbitL', 'orbitR', 'truckL', 'truckR');
  }
  const seed = stableHash(`${shotId}|${key}|${Math.max(1, actorCount)}`);
  const start = seed % bank.length;
  for (let offset = 0; offset < bank.length; offset++) {
    const candidate = bank[(start + offset) % bank.length];
    if (candidate !== previousMove) return candidate;
  }
  return bank[start];
}

export function resolveCameraMove(
  spec: CameraSpec | undefined,
  shotId: string,
  actorCount: number,
  previousMove?: string,
): CameraSpec {
  if (!spec || spec.move !== 'auto') return spec || {};
  return { ...spec, move: chooseCameraMove(shotId, spec.shot, actorCount, previousMove) };
}


/**
 * Resolve every `move: auto` in timeline order before Remotion starts rendering frames.
 * Remotion may render frames out of order, so this pre-pass is the reliable place to avoid
 * adjacent repeated moves while keeping each frame render completely deterministic.
 */
export function resolveEpisodeCameraMoves(shots: Shot[]): Shot[] {
  let previousMove: string | undefined;
  return shots.map(shot => {
    if (shot.kind === 'card') {
      previousMove = undefined;
      return shot;
    }
    const camera = resolveCameraMove(shot.camera, shot.id || 'shot', (shot.actors || []).length, previousMove);
    previousMove = camera.move || 'drift'; // camsolve defaults to a subtle drift when move is omitted
    return shot.camera?.move === 'auto' ? { ...shot, camera } : shot;
  });
}
