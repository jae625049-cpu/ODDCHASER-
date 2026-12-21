// Checks an episode spec against the registries so mistakes fail fast with a readable list.
// Runs inside calculateMetadata; check from the CLI with:
//   npx remotion compositions src/index.ts --props='{"slug":"<slug>"}'
import { CARDS } from '../cards';
import { SETS } from '../sets';
import { PALETTES } from '../sets/look';
import { FACES, POSES } from '../engine/rig';
import type { Episode, Shot3D } from '../types';
import { castOf, splitPlace } from './resolve';

// Mirrors LIB in tools/sfx/episode_audio.py
export const SFX_NAMES = ['whoosh', 'whooshUp', 'swoosh', 'boom', 'farBoom', 'thud', 'footsteps', 'gulp', 'click', 'pop', 'cloth', 'heartbeat',
  'subdrop', 'riser', 'swell', 'zap', 'crackle', 'wind', 'debris', 'rustle', 'chime', 'glint', 'ticks'];
export const PROPS = ['table', 'roundTable', 'chair', 'bed', 'desk', 'deskLamp', 'door', 'window', 'shelf', 'plant', 'tree', 'bush', 'lamp', 'fence', 'car', 'house', 'building', 'clock', 'rug', 'crowd', 'sign', 'screen', 'box', 'crate', 'ball', 'basketball', 'cup', 'phone', 'book', 'laptop', 'glow', 'pillar', 'wall', 'portal', 'cone', 'trophy', 'skateboard', 'spot', 'fire', 'smoke', 'firetruck', 'basket', 'binoculars', 'trafficlight', 'pizza', 'paperStar', 'sandwich', 'tablet', 'smartwatch', 'desktopComputer', 'television', 'camera', 'securityCamera', 'printer', 'router', 'gameConsole', 'microwave', 'refrigerator', 'oven', 'washingMachine', 'coffeeMachine', 'blender', 'toaster', 'electricKettle', 'cashRegister', 'cardTerminal', 'barcodeScanner', 'atm', 'vendingMachine', 'calculator', 'projector', 'speaker', 'microphone', 'headphones', 'patientMonitor', 'ivStand', 'defibrillator', 'digitalScale', 'thermometer', 'ticketMachine', 'parkingMeter', 'cashCounter', 'portableRadio', 'walkieTalkie', 'fan', 'airConditioner', 'vacuumCleaner', 'drill', 'toolbox', 'taximeter'];
const SHOTS = ['establishing', 'wide', 'full', 'medium', 'close', 'xclose', 'insert'];
const MOVES = ['auto', 'static', 'drift', 'pushIn', 'pullOut', 'orbitL', 'orbitR', 'craneUp', 'craneDown', 'truckL', 'truckR', 'track', 'crashIn', 'shake', 'handheld'];
const OVERLAYS = ['label', 'title', 'stopwatch', 'stat', 'bubble', 'thought', 'caption', 'flash', 'counter', 'news', 'hudList'];

export function validate(ep: Episode): string[] {
  const out: string[] = [];
  const cast = castOf(ep);
  if (!ep.voice?.id) out.push('voice.id missing');
  const speakers = ['narrator', 'male', 'female', ...Object.keys(ep.voices || {})];
  ep.shots.forEach((shot, i) => {
    const at = `shot ${i}`;
    if (shot.who && !speakers.includes(shot.who)) out.push(`${at}: unknown speaker who:"${shot.who}" (have: ${speakers.join(', ')})`);
    if (!shot.vo && !shot.hold) out.push(`${at}: needs "vo" or "hold"`);
    (shot.sfx || []).forEach(c => { if (!SFX_NAMES.includes(c.name)) out.push(`${at}: unknown sfx "${c.name}"`); });
    (shot.overlays || []).forEach(o => { if (!OVERLAYS.includes(o.type)) out.push(`${at}: unknown overlay "${o.type}"`); });
    if (shot.kind === 'card') {
      if (!CARDS[shot.card as string]) out.push(`${at}: unknown card "${shot.card}" (have: ${Object.keys(CARDS).join(', ')})`);
      return;
    }
    const s = shot as Shot3D;
    const set = SETS[s.set];
    if (!set) {
      out.push(`${at}: unknown set "${s.set}" (have: ${Object.keys(SETS).join(', ')})`);
      return;
    }
    if (s.time && !PALETTES[s.time]) out.push(`${at}: unknown time/palette "${s.time}"`);
    const mark = (p: unknown, what: string) => {
      if (typeof p !== 'string') return;
      const { name } = splitPlace(p, set.marks);
      if (!set.marks[name]) out.push(`${at}: ${what} mark "${name}" not in set ${s.set} (have: ${Object.keys(set.marks).join(', ')})`);
    };
    (s.actors || []).forEach(a => {
      if (!cast[a.id]) out.push(`${at}: unknown cast "${a.id}"`);
      mark(a.pos, `actor ${a.id}`);
      (a.path || []).forEach(w => mark(w.pos, `actor ${a.id} path`));
      const poses = [a.pose, ...(a.poses || []).map(k => k.pose)];
      poses.forEach(p => { if (typeof p === 'string' && !POSES[p]) out.push(`${at}: unknown pose "${p}"`); });
      const seatedPoseNames = poses.filter((p): p is string => typeof p === 'string');
      const requiresSeat = seatedPoseNames.some(p => ['sit','sitThink','sitSlump'].includes(p));
      const sleepsOnBed = seatedPoseNames.includes('sleep');
      if (requiresSeat && !a.support) out.push(`${at}: actor ${a.id} uses a seated pose without an explicit furniture support anchor`);
      if (sleepsOnBed && (!a.support || set.furniture?.[a.support.furnitureId]?.kind !== 'bed')) out.push(`${at}: actor ${a.id} uses sleep pose without a bed support anchor`);
      if (a.acting && !['hero','merchant','parent','medical','patient-child','hospital-staff','bystander','customer'].includes(a.acting.role)) out.push(`${at}: actor ${a.id} has unknown acting role "${a.acting.role}"`);
      if (a.acting?.mode && !['auto','manual'].includes(a.acting.mode)) out.push(`${at}: actor ${a.id} has unknown acting mode "${a.acting.mode}"`);
      if (a.acting?.intensity && !['subtle','natural','expressive'].includes(a.acting.intensity)) out.push(`${at}: actor ${a.id} has unknown acting intensity "${a.acting.intensity}"`);
      if (a.support) {
        const zone = set.furniture?.[a.support.furnitureId];
        if (!zone || zone.kind === 'table') out.push(`${at}: actor ${a.id} references unknown/non-sittable support furniture "${a.support.furnitureId}" in set ${s.set}`);
        if (zone && a.support.kind && a.support.kind !== zone.kind) out.push(`${at}: actor ${a.id} support kind "${a.support.kind}" does not match ${a.support.furnitureId} kind "${zone.kind}"`);
        if (a.support.pose && !POSES[a.support.pose]) out.push(`${at}: actor ${a.id} references unknown support pose "${a.support.pose}"`);
        if (a.support.seatHeight !== undefined && zone?.seatHeight !== undefined && Math.abs(a.support.seatHeight - zone.seatHeight) > 0.04) out.push(`${at}: actor ${a.id} seatHeight ${a.support.seatHeight.toFixed(3)} m disagrees with ${a.support.furnitureId} surface ${zone.seatHeight.toFixed(3)} m`);
        if (a.path?.length) out.push(`${at}: actor ${a.id} cannot combine a furniture support with a movement path. Keep the actor seated in this shot, then start walking in a separate shot after the stand-up transition.`);
        if (a.support.releaseAt !== undefined && (a.support.releaseAt < 0 || a.support.releaseAt > 120)) out.push(`${at}: actor ${a.id} support.releaseAt is outside the supported shot range`);
        if (a.support.releaseDuration !== undefined && (a.support.releaseDuration < 0.35 || a.support.releaseDuration > 2.5)) out.push(`${at}: actor ${a.id} support.releaseDuration must be between 0.35 and 2.5 seconds`);
      }
      const faces = [a.face, ...(a.faces || []).map(k => k.face)];
      faces.forEach(f => { if (typeof f === 'string' && !FACES[f]) out.push(`${at}: unknown face "${f}"`); });
    });
    (s.props || []).forEach(p => { if (!PROPS.includes(p.type)) out.push(`${at}: unknown prop "${p.type}"`); mark(p.pos, `prop ${p.type}`); });
    if (s.crowd) {
      const count = s.crowd.count ?? 0;
      if (!Number.isInteger(count) || count < 0 || count > 120) out.push(`${at}: crowd.count must be an integer from 0 to 120`);
      if (s.crowd.activity && !['idle', 'walk'].includes(s.crowd.activity)) out.push(`${at}: unknown crowd.activity "${s.crowd.activity}"`);
      if (s.crowd.palette && (!Array.isArray(s.crowd.palette) || s.crowd.palette.some(c => typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c)))) out.push(`${at}: crowd.palette entries must be six-digit hex colours`);
      if (s.crowd.center && (!Array.isArray(s.crowd.center) || s.crowd.center.length !== 3 || s.crowd.center.some(n => !Number.isFinite(n)))) out.push(`${at}: crowd.center must be a finite [x,y,z] vector`);
    }
    const c = s.camera;
    if (c) {
      if (c.shot && !SHOTS.includes(c.shot)) out.push(`${at}: unknown camera.shot "${c.shot}"`);
      if (c.move && !MOVES.includes(c.move)) out.push(`${at}: unknown camera.move "${c.move}"`);
      if (c.move === 'auto' && (c.path?.length || (c.pos && c.look) || c.to)) out.push(`${at}: camera.move "auto" cannot be combined with an explicit camera path/placement; author the move explicitly or remove the path`);
      const ids = Array.isArray(c.target) ? (typeof c.target[0] === 'string' ? (c.target as string[]) : []) : typeof c.target === 'string' ? [c.target] : [];
      ids.forEach(id => { if (!(s.actors || []).some(a => a.id === id)) out.push(`${at}: camera target "${id}" is not in this shot`); });
    }
  });
  (ep.music || []).forEach(m => { if (m.shot >= ep.shots.length) out.push(`music cue at shot ${m.shot} is past the last shot`); });
  return out;
}
