// JSON-serialisable snapshot of the RUNTIME registries (sets, marks, furniture, poses, faces, cast, props, SFX).
// The story director (tools/production/lib/story-director-core.mjs) plans only against this snapshot, so a plan can
// never reference an ID that the renderer does not actually have. Bundled for Node by tools/qc/node-harness.mjs.
import { SETS } from '../sets';
import { POSES, FACES } from '../engine/rig';
import { CAST } from '../cast';
import { PROPS, SFX_NAMES } from './validate';

export function registrySnapshot() {
  return {
    sets: Object.fromEntries(Object.entries(SETS).map(([id, d]) => [id, {
      interior: Boolean(d.interior), palette: d.palette,
      marks: d.marks,
      furniture: Object.fromEntries(Object.entries(d.furniture || {}).map(([fid, f]) => [fid, { kind: f.kind, center: f.center, seatHeight: f.seatHeight, exit: f.exit }])),
      room: d.room ? { min: d.room.min, max: d.room.max } : undefined,
    }])),
    poses: Object.keys(POSES), faces: Object.keys(FACES), cast: Object.keys(CAST), castDetails: JSON.parse(JSON.stringify(CAST)), props: PROPS, sfx: SFX_NAMES,
  };
}
