// Purpose-built cinematic locations for narrated What-If episodes.
// Geometry is procedural, deterministic and self-contained: no remote models or textures.
import React from 'react';
import type { SetDef, SetProps } from './index';
import type { Vec3 } from '../types';
import { At, Ball, Box, Chair, Cyl, Door, Ground, Plane, Sign, Table, Window } from './kit';
import { Batched, plankFloor, Shell } from './roomkit';

const WoodFloor: React.FC<{ id: string; x0: number; x1: number; z0: number; z1: number; tones?: string[] }> = ({ id, x0, x1, z0, z1, tones = ['#654b3b', '#795b45', '#8a684d', '#5a4439'] }) => (
  <Batched id={id} build={b => plankFloor(b, x0, x1, z0, z1, 0.48, tones, 29, 0)} />
);

const Supercar: React.FC<{ p?: Vec3; color?: string; scale?: number }> = ({ p = [0, 0, 0], color = '#080b13', scale = 1 }) => (
  <At p={p} s={scale}>
    <Box p={[0, 0.48, 0]} s={[1.65, 0.48, 3.8]} c={color} />
    <Box p={[0, 0.82, -0.15]} s={[1.22, 0.47, 1.78]} c={color} />
    <Box p={[0, 0.88, -0.13]} s={[1.08, 0.34, 1.48]} c="#25384b" opacity={0.9} />
    <Box p={[0, 0.77, 1.48]} s={[1.52, 0.11, 0.22]} c="#151a25" />
    <Box p={[-0.58, 0.52, 1.94]} s={[0.3, 0.09, 0.035]} c="#fff0bb" glow />
    <Box p={[0.58, 0.52, 1.94]} s={[0.3, 0.09, 0.035]} c="#fff0bb" glow />
    <Box p={[-0.52, 0.43, -1.94]} s={[0.34, 0.08, 0.035]} c="#e22b37" glow />
    <Box p={[0.52, 0.43, -1.94]} s={[0.34, 0.08, 0.035]} c="#e22b37" glow />
    {[-1, 1].flatMap(x => [-1, 1].map(z => (
      <At key={`${x}-${z}`} p={[x * 0.83, 0.36, z * 1.27]} r={[0, 0, Math.PI / 2]}>
        <Cyl s={[0.34, 0.16, 0.34]} c="#101319" />
        <Cyl s={[0.18, 0.17, 0.18]} c="#9da8b5" />
      </At>
    )))}
  </At>
);

const BedUnit: React.FC<{ p: Vec3; color?: string; monitor?: boolean }> = ({ p, color = '#e8edf3', monitor = true }) => (
  <At p={p}>
    <Box p={[0, 0.27, 0]} s={[1.05, 0.17, 2.0]} c="#aab6c4" />
    <Box p={[0, 0.43, 0]} s={[0.98, 0.18, 1.9]} c={color} />
    <Box p={[0, 0.56, -0.69]} s={[0.78, 0.11, 0.42]} c="#ffffff" />
    {[[-0.42, -0.78], [0.42, -0.78], [-0.42, 0.78], [0.42, 0.78]].map(([x, z], i) => <Cyl key={i} p={[x, 0.12, z]} r={[Math.PI / 2, 0, 0]} s={[0.09, 0.035, 0.09]} c="#596574" />)}
    <Box p={[0, 0.88, -1.04]} s={[0.95, 0.08, 0.06]} c="#9ba8b8" />
    {monitor && <At p={[0.74, 0.95, -0.56]}><Box s={[0.35, 0.34, 0.08]} c="#252e3b" /><Box p={[0, 0, 0.047]} s={[0.27, 0.22, 0.012]} c="#71e4c1" glow /></At>}
  </At>
);

export const ApartmentNight: React.FC<SetProps> = () => (
  <>
    <Shell x0={-5} x1={5} z0={-4.5} z1={5.5} h={3.15} wall="#554c51" back="#62575b" left="#49434b" right="#51464c" ceiling="#282932" />
    <WoodFloor id="episode-apartment-floor" x0={-5} x1={5} z0={-4.5} z1={5.5} tones={['#493b36', '#58463b', '#665044']} />
    <Window p={[-2.55, 1.95, -4.46]} w={2.5} h={1.5} glass="#182a49" frame="#393b45" lit />
    <Box p={[-2.55, 1.95, -4.43]} s={[0.035, 1.5, 0.035]} c="#44434a" />
    {/* Low sofa frame, seat cushion, rear backrest and arms. Seat top is 0.58 m. */}
    <Box p={[1.5, 0.24, 2.15]} s={[2.7, 0.48, 1.0]} c="#48434d" />
    <Box p={[1.5, 0.51, 2.30]} s={[2.48, 0.14, 0.68]} c="#655b66" />
    <Box p={[1.5, 0.91, 1.69]} s={[2.62, 0.78, 0.22]} c="#55505a" />
    <Box p={[0.28, 0.69, 2.15]} s={[0.28, 0.38, 1.0]} c="#514b55" />
    <Box p={[2.72, 0.69, 2.15]} s={[0.28, 0.38, 1.0]} c="#514b55" />
    <Box p={[0.0, 0.35, 0.15]} s={[1.2, 0.14, 0.72]} c="#533e34" />
    <Box p={[0, 0.85, -3.9]} s={[1.25, 0.8, 0.12]} c="#292a31" />
    <Box p={[0, 0.9, -3.82]} s={[1.05, 0.58, 0.02]} c="#263c58" glow />
    <Box p={[-3.6, 0.9, -1.2]} s={[0.65, 1.6, 0.65]} c="#77706a" />
    <Box p={[3.75, 1.4, -3.65]} s={[0.28, 2.7, 0.28]} c="#403b3a" />
    <Ball p={[3.75, 2.8, -3.65]} s={0.32} c="#f6c875" glow />
    <Table p={[-1.8, 0, 1.6]} w={1.0} d={0.7} c="#76563d" />
    <Door p={[4.48, 0, 3.1]} c="#594237" frame="#a9947b" />
  </>
);

export const Showroom: React.FC<SetProps> = ({ t }) => (
  <>
    <Ground c="#252a35" size={120} y={-0.02} />
    <Box p={[0, 3.1, -8]} s={[27, 6.2, 0.6]} c="#394553" />
    <Box p={[0, 6.3, -8]} s={[28, 0.28, 1.0]} c="#9eaaba" />
    {[-12, -6, 0, 6, 12].map(x => <Box key={x} p={[x, 3.0, -7.65]} s={[0.16, 5.7, 0.12]} c="#aebdca" />)}
    <Plane p={[0, 3.0, -7.6]} s={[25.5, 5.6, 1]} c="#263a51" glow opacity={0.24} />
    <Box p={[0, 6.35, 0]} s={[29, 0.35, 20]} c="#333844" />
    <Box p={[0, -0.02, 0]} s={[29, 0.12, 21]} c="#777c83" />
    <Box p={[-10, 2.6, -1]} s={[0.12, 5.2, 13]} c="#b6bdc4" />
    <Box p={[10, 2.6, -1]} s={[0.12, 5.2, 13]} c="#b6bdc4" />
    <Box p={[0, 5.45, -1]} s={[20, 0.16, 12]} c="#424a58" />
    {[[-8, 4.5, -5], [0, 4.5, -5], [8, 4.5, -5]].map(([x, y, z], i) => <group key={i}><Cyl p={[x, y, z]} s={[0.09, 1.2, 0.09]} c="#343a47" /><Ball p={[x, y - 0.6 + Math.abs(Math.sin(t * 1.5 + i)) * 0.12, z]} s={0.2} c="#fff0c4" glow /></group>)}
    <Box p={[0, 0.08, 0]} s={[4.8, 0.12, 7.0]} c="#9ba4b0" />
    <Supercar p={[0, 0.2, 0.1]} color="#080b13" scale={1.12} />
    <Supercar p={[-7, 0.15, -2.8]} color="#e8e9ec" scale={0.8} />
    <Sign p={[0, 4.3, -7.28]} w={5.5} h={1.0} text="MOTOR HOUSE" bg="#152235" fg="#f4ead6" />
  </>
);

export const Penthouse: React.FC<SetProps> = () => (
  <>
    <Shell x0={-8} x1={8} z0={-5.5} z1={8.5} h={4.4} wall="#353d4a" back="#303b4b" left="#4b4650" right="#3e4652" ceiling="#222a35" />
    <WoodFloor id="episode-penthouse-floor" x0={-8} x1={8} z0={-5.5} z1={8.5} tones={['#5b463a', '#745641', '#84674f']} />
    {[-5.5, -1.85, 1.85, 5.5].map((x, i) => <Window key={i} p={[x, 2.2, -5.46]} w={3.45} h={3.55} glass="#172d4a" frame="#a6aebb" lit />)}
    {Array.from({ length: 9 }, (_, i) => <Box key={i} p={[-7 + i * 1.8, 1.4 + (i % 3) * 0.6, -7.3]} s={[0.8, 2.8 + (i % 3) * 1.2, 0.7]} c={['#283c59', '#34465f', '#243247'][i % 3]} />)}
    {/* Sectional sofa rebuilt at a human sitting height: cushion surface 0.58 m. */}
    <Box p={[0, 0.24, 2.1]} s={[4.6, 0.48, 1.35]} c="#394451" />
    <Box p={[0, 0.51, 2.30]} s={[4.25, 0.14, 0.92]} c="#586474" />
    <Box p={[0, 0.90, 1.57]} s={[4.25, 0.76, 0.22]} c="#424d5c" />
    <Box p={[-2.12, 0.69, 2.25]} s={[0.36, 0.38, 1.18]} c="#424d5c" />
    <Box p={[2.12, 0.69, 2.25]} s={[0.36, 0.38, 1.18]} c="#424d5c" />
    <Table p={[-4.6, 0, 0.3]} w={2.2} d={1.1} c="#8c765f" />
    {[-5.1, -4.1, 4.1, 5.1].map((x, i) => <Chair key={i} p={[x, 0, 0.35]} r={i < 2 ? 0 : Math.PI} c="#303846" />)}
    <Box p={[5.75, 0.7, 4.4]} s={[2.2, 1.4, 0.5]} c="#272e39" />
    <Box p={[5.75, 1.45, 4.15]} s={[2.2, 0.08, 0.08]} c="#d9b879" />
    <Box p={[-6.1, 0.04, -1.0]} s={[2.6, 0.08, 1.7]} c="#1e303e" glow opacity={0.5} />
    <Box p={[-6.1, 0.12, -1.0]} s={[2.5, 0.08, 1.6]} c="#4ba8bf" glow opacity={0.42} />
  </>
);

export const PrivateJet: React.FC<SetProps> = () => (
  <>
    <Shell x0={-3.3} x1={3.3} z0={-9} z1={9} h={3.05} wall="#3c4657" back="#566171" left="#4b5564" right="#4b5564" ceiling="#242c37" />
    <WoodFloor id="episode-jet-floor" x0={-3.3} x1={3.3} z0={-9} z1={9} tones={['#473b34', '#5b4b3d', '#6d5946']} />
    {[-7, -4, -1, 2, 5, 8].map(z => <React.Fragment key={z}>
      <Window p={[-3.27, 1.95, z]} r={Math.PI / 2} w={1.18} h={0.75} glass="#1b4772" frame="#d5d8dc" />
      <Window p={[3.27, 1.95, z]} r={-Math.PI / 2} w={1.18} h={0.75} glass="#1b4772" frame="#d5d8dc" />
    </React.Fragment>)}
    {[-5.3, -0.3, 4.7].map(z => <React.Fragment key={z}>
      {[-1.62, 1.62].map(x => <At key={x} p={[x, 0, z]}>
        {/* Aircraft seat: low pedestal, thin seat pad (top 0.62 m), upright back and headrest. */}
        <Box p={[0, 0.28, 0]} s={[1.12, 0.56, 1.28]} c="#202a37" />
        <Box p={[0, 0.55, 0.12]} s={[1.02, 0.14, 1.02]} c="#3b4656" />
        <Box p={[0, 0.94, -0.38]} s={[1.08, 0.78, 0.22]} c="#313d4d" />
        <Box p={[0, 1.37, -0.39]} s={[0.92, 0.12, 0.18]} c="#313d4d" />
        <Box p={[-0.56, 0.72, 0.10]} s={[0.10, 0.20, 0.78]} c="#293342" />
        <Box p={[0.56, 0.72, 0.10]} s={[0.10, 0.20, 0.78]} c="#293342" />
        <Box p={[0, 1.39, -0.26]} s={[0.88, 0.06, 0.06]} c="#c3a875" />
      </At>)}
      <Box p={[0, 0.42, z]} s={[1.0, 0.08, 1.45]} c="#c4b79e" />
    </React.Fragment>)}
    <Box p={[0, 2.83, 0]} s={[4.6, 0.18, 13]} c="#6e7784" />
    <Box p={[0, 2.1, 0]} s={[0.12, 0.12, 11]} c="#e0c58b" />
  </>
);

export const NeighborhoodRestaurant: React.FC<SetProps> = () => (
  <>
    <Shell x0={-5.5} x1={5.5} z0={-4.5} z1={6.5} h={3.35} wall="#8a6952" back="#6d5142" left="#755541" right="#80634f" ceiling="#332a28" />
    <WoodFloor id="episode-restaurant-floor" x0={-5.5} x1={5.5} z0={-4.5} z1={6.5} tones={['#76563e', '#8d6849', '#674d3a']} />
    <Window p={[-3.4, 1.65, -4.46]} w={2.25} h={1.3} glass="#25354c" frame="#c4a783" lit />
    <Box p={[0, 1.18, -4.15]} s={[5.9, 0.22, 0.5]} c="#4b3026" />
    <Box p={[0, 1.55, -4.1]} s={[5.5, 0.38, 0.08]} c="#282624" />
    <Sign p={[0, 1.57, -4.02]} w={4.4} h={0.3} text="FRESH FOOD  •  DAILY" bg="#242321" fg="#f5e3bf" />
    <Box p={[3.65, 0.58, -2.8]} s={[2.7, 1.15, 1.25]} c="#5b3b2c" />
    <Box p={[3.65, 1.17, -2.15]} s={[2.7, 0.08, 0.08]} c="#b88a54" />
    <Table p={[-2.5, 0, -1.1]} w={1.25} d={0.82} c="#885e3e" />
    <Chair p={[-3.25, 0, -1.1]} r={Math.PI / 2} c="#76513a" />
    <Chair p={[-1.75, 0, -1.1]} r={-Math.PI / 2} c="#76513a" />
    <Table p={[1.05, 0, 1.7]} w={1.35} d={0.88} c="#8d6342" />
    {/* Chairs face the table: the +z chair looks -z; the -z chair looks +z. */}
    <Chair p={[1.05, 0, 2.45]} r={Math.PI} c="#76513a" />
    <Chair p={[1.05, 0, 0.95]} c="#76513a" />
    <Box p={[-4.6, 1.45, 1.5]} s={[0.18, 2.6, 0.18]} c="#48372d" />
    <Ball p={[-4.6, 2.8, 1.5]} s={0.18} c="#f6c779" glow />
    <Door p={[5.0, 0, 4.7]} c="#533728" frame="#c3a57e" />
  </>
);

export const HospitalCorridor: React.FC<SetProps> = ({ t }) => {
  const pulse = Math.sin(t * 17) > 0.15;
  return (
    <>
      <Shell x0={-4.4} x1={4.4} z0={-12} z1={12} h={3.35} wall="#dce3e9" back="#e8edf1" left="#d2dbe3" right="#d2dbe3" ceiling="#c8d2dc" />
      <Plane p={[0, 0, 0]} r={[-Math.PI / 2, 0, 0]} s={[8.8, 24, 1]} c="#b9c5cf" />
      <Plane p={[0, 0.006, 0]} r={[-Math.PI / 2, 0, 0]} s={[3.6, 24, 1]} c="#dfe5e9" />
      {[-9, -4, 1, 6, 10].map(z => <React.Fragment key={z}>
        <Door p={[-4.35, 0, z]} r={Math.PI / 2} c="#aab9c7" frame="#f5f7f8" />
        <Door p={[4.35, 0, z]} r={-Math.PI / 2} c="#aab9c7" frame="#f5f7f8" />
      </React.Fragment>)}
      {[-9, -5, -1, 3, 7, 11].map((z, i) => <React.Fragment key={z}>
        <Box p={[0, 3.12, z]} s={[1.7, 0.06, 0.42]} c="#ffffff" glow />
        <Box p={[0, 3.02, z]} s={[1.1, 0.035, 0.2]} c={pulse || i % 2 ? '#fff7de' : '#b7d7ef'} glow />
      </React.Fragment>)}
      <BedUnit p={[-1.95, 0, -4.2]} />
      <BedUnit p={[1.95, 0, 3.0]} color="#e4ecf1" />
      <Box p={[2.9, 0.95, -8.0]} s={[1.2, 1.8, 0.55]} c="#8ca0ad" />
      <Box p={[2.9, 1.95, -8.0]} s={[1.2, 0.22, 0.55]} c="#303b48" />
      <Box p={[2.9, 1.97, -7.7]} s={[0.88, 0.12, 0.02]} c="#65d8ae" glow />
      <Sign p={[0, 2.75, -11.9]} w={3.6} h={0.48} text="CHILDREN'S HOSPITAL" bg="#2e5670" fg="#ffffff" />
      <Box p={[-4.2, 2.7, 0]} s={[0.08, 0.22, 0.5]} c={pulse ? '#e74443' : '#742c32'} glow />
      {pulse && <Ball p={[-4.0, 2.7, 0]} s={0.24} c="#ed4545" glow />}
    </>
  );
};

export const HospitalExterior: React.FC<SetProps> = ({ t }) => {
  const red = Math.floor(t * 3) % 2 === 0;
  const blue = !red;
  return (
    <>
      <Ground c="#242b39" size={180} />
      <Box p={[0, 5.0, -15]} s={[36, 10, 1.0]} c="#aebbc7" />
      <Box p={[0, 9.8, -15]} s={[36, 0.3, 1.2]} c="#6a8193" />
      {[-14, -8, -2, 4, 10, 16].map(x => <React.Fragment key={x}>
        <Window p={[x, 6.3, -14.46]} w={3.2} h={3.6} glass="#263d58" frame="#e1e8ed" lit />
        <Box p={[x, 3.1, -14.45]} s={[2.8, 2.2, 0.08]} c="#91a4b5" />
      </React.Fragment>)}
      <Box p={[0, 1.85, -14.2]} s={[6.0, 3.7, 0.22]} c="#dce4eb" />
      <Box p={[0, 1.65, -14.04]} s={[2.2, 3.3, 0.12]} c="#31485c" />
      <Sign p={[0, 7.35, -14.42]} w={8.5} h={0.95} text="CHILDREN'S HOSPITAL" bg="#2d5976" fg="#ffffff" />
      <At p={[1.3, 0, 0]}>
        <Box p={[0, 0.85, 0]} s={[2.15, 1.45, 4.4]} c="#e6e8e9" />
        <Box p={[-0.42, 1.62, -0.7]} s={[1.25, 0.65, 1.65]} c="#dce4e9" />
        <Box p={[-0.42, 1.62, -0.7]} s={[1.12, 0.5, 0.04]} c="#a8c6d8" />
        <Box p={[0, 1.1, 2.21]} s={[1.55, 0.48, 0.06]} c="#d52e37" />
        <Box p={[-1.08, 0.35, 1.35]} s={[0.035, 0.22, 0.035]} c="#ffffff" />
        <Box p={[1.08, 0.35, 1.35]} s={[0.035, 0.22, 0.035]} c="#ffffff" />
        {[-1, 1].map(s => <At key={s} p={[s * 0.82, 0.44, -1.35]} r={[0, 0, Math.PI / 2]}><Cyl s={[0.38, 0.13, 0.38]} c="#1a1c22" /></At>)}
        <Box p={[-0.45, 1.95, -0.52]} s={[0.38, 0.12, 0.2]} c={red ? '#ef3434' : '#5b2527'} glow />
        <Box p={[0.42, 1.95, -0.52]} s={[0.38, 0.12, 0.2]} c={blue ? '#347fff' : '#1d3b72'} glow />
      </At>
      <Box p={[-4.0, 0.25, 3.0]} s={[0.24, 0.5, 0.24]} c="#687887" />
      <Ball p={[-4.0, 0.7, 3.0]} s={0.23} c="#fff0bf" glow />
      <Box p={[4.0, 0.25, 3.0]} s={[0.24, 0.5, 0.24]} c="#687887" />
      <Ball p={[4.0, 0.7, 3.0]} s={0.23} c="#fff0bf" glow />
    </>
  );
};

// These dollhouse interiors are open toward +z; keep the camera free to stand outside that open side.
// The back wall, side walls and ceiling remain hard camera bounds.
const interiorRoom = (x: number, backZ: number, h: number): SetDef['room'] => ({ min: [-x, 0, -backZ], max: [x, h, 40] });

export const EPISODE_LOCATION_SETS: Record<string, SetDef> = {
  apartmentNight: { component: ApartmentNight, palette: 'interiorNight', marks: { center: [0, 0, 0.1], sofa: [1.5, 0, 2.32], window: [-2.2, 0, -1.2], desk: [0, 0, -1.0], door: [3.5, 0, 3.0] }, furniture: { sofa: { kind: 'sofa', center: [1.5, 0.51, 2.30], halfExtents: [1.22, 0.07, 0.34], seatHeight: 0.58, exit: [0, 0, 0.92] } }, cameraBlockers: [ { id:'apartment-sofa', center:[1.5,0.67,1.98], halfExtents:[1.43,0.72,0.69], padding:0.20 }, { id:'apartment-coffee-table', center:[0,0.43,0.15], halfExtents:[0.68,0.17,0.43], padding:0.18 }, { id:'apartment-tv-console', center:[0,0.86,-3.82], halfExtents:[0.72,0.45,0.18], padding:0.12 } ], interior: true, room: interiorRoom(5, 5.5, 3.15), description: 'Modest night-time apartment: dark compact room, old sofa, small coffee table, cheap TV, narrow window with night city glow, worn wooden floor. Marks: center [0,0,0.1], sofa [1.5,0,2.32] (center of low seat cushion). Sofa seat surface y=0.58 m, front faces +z. Wide camera [0,2.2,9] look [0,1.2,0]; close camera [1,1.8,4] look [0,1.3,0].' },
  showroom: { component: Showroom, palette: 'interior', marks: { car: [0, 0, 0], manager: [-4, 0, 1.8], entrance: [0, 0, 7], podium: [0, 0, -3] }, cameraBlockers: [{ id:'showroom-display-car', center:[0,0.78,0], halfExtents:[1.35,0.88,2.35], padding:0.18 }, { id:'showroom-podium', center:[0,0.48,-3], halfExtents:[0.62,0.48,0.42], padding:0.12 }], shadowBox: 24, description: 'Premium glass-front supercar showroom with polished stone floor, overhead spotlights, two display cars, MOTOR HOUSE sign. Marks: car [0,0,0], manager [-4,0,1.8], entrance [0,0,7], podium [0,0,-3]. Wide camera [0,3.2,13] look [0,1,-1]; hero-car close [3,1.5,5] look [0,0.8,0].' },
  penthouse: { component: Penthouse, palette: 'interiorNight', marks: { lounge: [0, 0, 2.30], window: [0, 0, -3.8], dining: [-4.6, 0, 0.3], bar: [5.7, 0, 4.4], pool: [-6.1, 0, -1] }, furniture: { sectionalSofa: { kind: 'sofa', center: [0, 0.51, 2.30], halfExtents: [2.12, 0.07, 0.46], seatHeight: 0.58, exit: [0, 0, 1.15] } }, cameraBlockers: [ { id:'penthouse-sectional-sofa', center:[0,0.69,2.02], halfExtents:[2.34,0.72,0.76], padding:0.22 }, { id:'penthouse-dining-table', center:[-4.6,0.78,0.3], halfExtents:[1.25,0.82,0.72], padding:0.18 }, { id:'penthouse-bar', center:[5.75,0.88,4.4], halfExtents:[1.25,0.95,0.45], padding:0.18 } ], interior: true, room: interiorRoom(8, 8.5, 4.4), description: 'Luxury high-rise penthouse lounge, floor-to-ceiling city windows, skyline beyond glass, sectional sofa, dining area, bar, illuminated infinity pool edge. Marks: lounge [0,0,2.30] (center of low sectional seat cushion), window [0,0,-3.8], dining [-4.6,0,0.3], bar [5.7,0,4.4], pool [-6.1,0,-1]. Wide camera [0,2.4,11] look [0,1.5,-1]; window camera [2,2,-1] look [0,1.4,-5].' },
  privateJet: { component: PrivateJet, palette: 'interiorNight', marks: { aisle: [0, 0, 0], seatLeft: [-1.62, 0, -0.12], seatRight: [1.62, 0, -0.12], window: [-3, 0, 2.0], front: [0, 0, -7] }, furniture: { seatLeft: { kind: 'aircraft-seat', center: [-1.62, 0.55, -0.18], halfExtents: [0.51, 0.07, 0.51], seatHeight: 0.62, exit: [1.05, 0, 0.10] }, seatRight: { kind: 'aircraft-seat', center: [1.62, 0.55, -0.18], halfExtents: [0.51, 0.07, 0.51], seatHeight: 0.62, exit: [-1.05, 0, 0.10] } }, cameraBlockers: [ { id:'jet-left-seat', center:[-1.62,0.78,-0.3], halfExtents:[0.64,0.86,0.70], padding:0.18 }, { id:'jet-right-seat', center:[1.62,0.78,-0.3], halfExtents:[0.64,0.86,0.70], padding:0.18 }, { id:'jet-side-console', center:[2.85,0.8,-2.4], halfExtents:[0.35,0.75,2.2], padding:0.12 } ], interior: true, room: interiorRoom(3.3, 9, 3.05), description: 'Private jet cabin with narrow central aisle, paired luxury leather seats, oval windows showing blue sky, overhead luggage panels and warm ceiling strip. Seat pan top at y=0.62; left-seat exit is toward +x (aisle), right-seat exit toward -x. Wide camera [0,2.0,8] look [0,1.2,-2]; seat close [-0.5,1.4,2] look [1.6,1.1,-0.3].' },
  neighborhoodRestaurant: { component: NeighborhoodRestaurant, palette: 'interiorNight', marks: { table: [1.05, 0, 1.7], counter: [3.65, 0, -2.8], windowSeat: [-2.5, 0, -1.1], entrance: [4.4, 0, 4.7], owner: [3.0, 0, -2.6] }, furniture: { dinerChairNorth: { kind: 'chair', center: [1.05, 0.475, 2.45], halfExtents: [0.23, 0.025, 0.22], seatHeight: 0.50, exit: [-0.90, 0, 0.08] }, dinerChairSouth: { kind: 'chair', center: [1.05, 0.475, 0.95], halfExtents: [0.23, 0.025, 0.22], seatHeight: 0.50, exit: [0.90, 0, 0.08] }, diningTable: { kind: 'table', center: [1.05, 0.75, 1.7], halfExtents: [0.675, 0.405, 0.44] } }, cameraBlockers: [ { id:'diner-table', center:[1.05,0.78,1.7], halfExtents:[0.76,0.82,0.55], padding:0.17 }, { id:'diner-counter', center:[3.65,0.8,-2.8], halfExtents:[1.5,0.85,0.75], padding:0.18 }, { id:'diner-chair-north', center:[1.05,0.48,2.45], halfExtents:[0.34,0.62,0.34], padding:0.10 }, { id:'diner-chair-south', center:[1.05,0.48,0.95], halfExtents:[0.34,0.62,0.34], padding:0.10 } ], interior: true, room: interiorRoom(5.5, 6.5, 3.35), description: 'Small familiar neighborhood diner with warm wood floor, worn counter, handwritten menu board, a front window, modest tables, simple hanging lamp and welcoming ambience. The north chair at [1.05,0,2.45] faces -z toward the table; seat height 0.50 m. Standing exits move to the right-side aisle, not through the dining table. Marks: table [1.05,0,1.7], counter [3.65,0,-2.8], windowSeat [-2.5,0,-1.1], entrance [4.4,0,4.7], owner [3,0,-2.6]. Wide camera [0,2.1,10] look [0,1.2,-0.5]; table close [0,1.5,4] look [1,1,1.7].' },
  hospitalCorridor: { component: HospitalCorridor, palette: 'interiorNight', marks: { corridor: [0, 0, 0], bedA: [-1.95, 0, -4.2], bedB: [1.95, 0, 3], nurseDesk: [2.9, 0, -8], father: [0.8, 0, 4.5], girl: [1.5, 0, 4.5], generator: [2.9, 0, -8] }, furniture: { bedA: { kind: 'bed', center: [-1.95, 0.43, -4.2], halfExtents: [0.525, 0.09, 1.0], seatHeight: 0.52, exit: [0.78, 0, 0] }, bedB: { kind: 'bed', center: [1.95, 0.43, 3.0], halfExtents: [0.525, 0.09, 1.0], seatHeight: 0.52, exit: [-0.78, 0, 0] } }, cameraBlockers: [ { id:'hospital-bed-a', center:[-1.95,0.56,-4.2], halfExtents:[0.65,0.68,1.15], padding:0.16 }, { id:'hospital-bed-b', center:[1.95,0.56,3.0], halfExtents:[0.65,0.68,1.15], padding:0.16 }, { id:'hospital-nurse-station', center:[2.9,1.0,-8.0], halfExtents:[0.75,1.05,0.45], padding:0.15 } ], interior: true, room: { min: [-4.4, 0, -12], max: [4.4, 3.35, 40] }, description: 'Children hospital emergency corridor at night: pale clinical walls, alternating emergency ceiling panels, room doors, two wheeled patient beds with monitors, nurse station, red warning beacon and readable hospital sign. Beds occupy x±0.525 and z±1.0 around bedA/bedB; mattress top y=0.52. Patient bedB sitting mark is bedB+0,0,0.65. Staff should stand beside beds, never on mattress footprints. Wide camera [0,2.3,10] look [0,1,-3]; bed camera [-3.2,1.5,0] look [-1.95,0.9,-4.2].' },
  hospitalExterior: { component: HospitalExterior, palette: 'cityNight', marks: { entrance: [0, 0, -11], ambulance: [1.3, 0, 0], sidewalk: [0, 0, 3], hero: [-3.5, 0, 1] }, cameraBlockers: [{ id:'hospital-ambulance', center:[1.3,0.92,0], halfExtents:[1.15,1.08,2.35], padding:0.18 }, { id:'hospital-entry-canopy', center:[0,2.6,-11], halfExtents:[4.0,0.28,1.8], padding:0.12 }], shadowBox: 30, description: 'Children hospital exterior at night with tall clinical facade, lit windows, entrance sign, emergency ambulance with alternating red-blue beacons, lamps and wet-looking dark forecourt. Marks: entrance [0,0,-11], ambulance [1.3,0,0], sidewalk [0,0,3], hero [-3.5,0,1]. Establishing camera [0,5,15] look [0,3,-11]; ambulance close [4,2,6] look [1.3,1,0].' },
};
