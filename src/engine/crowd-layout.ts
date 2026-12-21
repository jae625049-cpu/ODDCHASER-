import type { Vec3 } from '../types';

export type CrowdSpec = {
  count?: number;
  center?: Vec3;
  width?: number;
  depth?: number;
  palette?: string[];
  seed?: number;
  activity?: 'idle' | 'walk';
  scale?: number;
};

export type CrowdPerson = {
  x: number;
  z: number;
  height: number;
  yaw: number;
  phase: number;
  color: string; // top / jacket color
  bottomColor: string; // trousers / skirt color
  stride: number;
};

const DEFAULT_PALETTE = ['#3979a8', '#c58b32', '#4b8c69', '#8a5e9e', '#a94f4f', '#71808e'];
const DEFAULT_BOTTOM_PALETTE = ['#27344a', '#443545', '#4a3c2e', '#273b39', '#39414b', '#343052'];

function seeded(seed: number) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Normalize untrusted episode JSON before it can allocate instanced geometry. */
export function normalizeCrowdSpec(input?: CrowdSpec): Required<CrowdSpec> {
  const count = Math.max(0, Math.min(120, Math.floor(Number(input?.count ?? 0) || 0)));
  const center = Array.isArray(input?.center) && input.center.length === 3 && input.center.every(Number.isFinite)
    ? input.center as Vec3 : [0, 0, -8] as Vec3;
  const palette = Array.isArray(input?.palette) && input.palette.length
    ? input.palette.filter((c): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).slice(0, 24)
    : DEFAULT_PALETTE;
  return {
    count,
    center,
    width: Math.max(0.5, Math.min(80, Number(input?.width ?? 12) || 12)),
    depth: Math.max(0.5, Math.min(40, Number(input?.depth ?? 4) || 4)),
    palette: palette.length ? palette : DEFAULT_PALETTE,
    seed: Math.trunc(Number(input?.seed ?? 17)) || 17,
    activity: input?.activity === 'walk' ? 'walk' : 'idle',
    scale: Math.max(0.35, Math.min(1.4, Number(input?.scale ?? 1) || 1)),
  };
}

/** Stable background-actor layout; never depends on frame time or global Math.random(). */
export function createCrowdLayout(input?: CrowdSpec): CrowdPerson[] {
  const spec = normalizeCrowdSpec(input);
  const random = seeded(spec.seed);
  const people: CrowdPerson[] = [];
  for (let i = 0; i < spec.count; i++) {
    const paletteIndex = Math.floor(random() * spec.palette.length);
    const topColor = spec.palette[paletteIndex];
    let bottomColor = DEFAULT_BOTTOM_PALETTE[(i * 3 + paletteIndex) % DEFAULT_BOTTOM_PALETTE.length];
    if (bottomColor.toLowerCase() === topColor.toLowerCase()) {
      bottomColor = DEFAULT_BOTTOM_PALETTE[(i * 3 + paletteIndex + 1) % DEFAULT_BOTTOM_PALETTE.length];
    }
    people.push({
      x: spec.center[0] + (random() - 0.5) * spec.width,
      z: spec.center[2] + (random() - 0.5) * spec.depth,
      height: (0.76 + random() * 0.30) * spec.scale,
      yaw: (random() - 0.5) * Math.PI * 2,
      phase: random() * Math.PI * 2,
      color: topColor,
      bottomColor,
      stride: 0.7 + random() * 0.75,
    });
  }
  return people;
}
