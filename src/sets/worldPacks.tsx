// Reusable environment expansion pack: distinct procedural 3D sets built from the engine's
// shared toon geometry. All layouts are deterministic; `variant` changes dressing only.
import React from 'react';
import type { SetDef, SetProps } from './index';
import { At, Ball, Box, Chair, Cone, Cyl, Ground, Plane, Sign, Table, Window, rng } from './kit';
import type { Vec3 } from '../types';

const ROOM = (x: number, z: number, h = 3.6) => ({ min: [-x, 0, -z] as Vec3, max: [x, h, 40] as Vec3 });
const RoomShell: React.FC<{ w: number; d: number; h: number; floor: string; wall: string; ceiling?: string }> = ({ w, d, h, floor, wall, ceiling = '#d8d9dc' }) => (
  <group>
    {/* Structural shell */}
    <Box p={[0, -0.08, 0]} s={[w, 0.16, d]} c={floor} />
    <Box p={[0, h / 2, -d / 2]} s={[w, h, 0.16]} c={wall} />
    <Box p={[-w / 2, h / 2, 0]} s={[0.16, h, d]} c={wall} />
    <Box p={[w / 2, h / 2, 0]} s={[0.16, h, d]} c={wall} />
    <Box p={[0, h, 0]} s={[w, 0.12, d]} c={ceiling} />
    {/* Architectural depth: layered skirting, wall pilasters, recessed ceiling coffers,
        and floor inlays. These are real meshes, not painted-on texture detail. */}
    <Box p={[0, 0.09, -d / 2 + 0.105]} s={[w - 0.22, 0.18, 0.055]} c="#777f86" />
    <Box p={[-w / 2 + 0.105, 0.09, 0]} s={[0.055, 0.18, d - 0.18]} c="#777f86" />
    <Box p={[w / 2 - 0.105, 0.09, 0]} s={[0.055, 0.18, d - 0.18]} c="#777f86" />
    {[-1, 1].map((side) => <group key={side}>
      <Box p={[side * (w / 2 - 0.22), h / 2, -d / 2 + 0.2]} s={[0.16, h - 0.32, 0.24]} c="#aeb8bd" />
      <Box p={[side * (w / 2 - 0.22), h / 2, d / 2 - 0.2]} s={[0.16, h - 0.32, 0.24]} c="#aeb8bd" />
      <Box p={[side * (w / 2 - 0.22), h - 0.22, 0]} s={[0.22, 0.12, d - 0.55]} c="#bfc8cc" />
      {/* Recessed side-wall bays with layered trim create real architectural depth. */}
      {[-0.31, 0.31].map((z) => <group key={`${side}-${z}`}>
        <Box p={[side * (w / 2 - 0.092), 1.62, z * d]} s={[0.035, 2.35, Math.min(1.45, d * 0.19)]} c="#87949c" />
        <Box p={[side * (w / 2 - 0.066), 1.62, z * d]} s={[0.018, 2.12, Math.min(1.22, d * 0.16)]} c="#c5cdd0" />
        <Box p={[side * (w / 2 - 0.052), 2.72, z * d]} s={[0.025, 0.045, Math.min(1.28, d * 0.17)]} c="#e0e4e3" />
      </group>)}
    </group>)}
    {/* Ceiling cross-beams, acoustic recesses and a second light row improve scale cues. */}
    {[-1, 1].map((side) => <Box key={`coffer-${side}`} p={[side * w * 0.22, h - 0.12, 0]} s={[0.09, 0.08, d - 0.5]} c="#8c989f" />)}
    {[-1, 1].map((side) => <Box key={`crossbeam-${side}`} p={[0, h - 0.12, side * d * 0.27]} s={[w - 0.5, 0.08, 0.09]} c="#aab5ba" />)}
    {[-1, 1].map((side) => <Box key={`floor-${side}`} p={[side * w * 0.22, 0.006, 0]} s={[0.025, 0.012, d - 0.35]} c="#aeb6b8" />)}
    {[-1, 0, 1].map((x) => <Box key={`light-${x}`} p={[x * w * 0.24, h - 0.045, -0.3]} s={[Math.max(0.65, w * 0.12), 0.025, 0.72]} c="#fff1c9" glow shadow={false} />)}
    {[-1, 1].map((x) => <Box key={`light-row-${x}`} p={[x * w * 0.34, h - 0.045, d * 0.27]} s={[Math.max(0.55, w * 0.09), 0.025, 0.52]} c="#fff5db" glow shadow={false} />)}
  </group>
);

// ------------------------------------ OUTDOOR WORLDS ------------------------------------
export const ForestWorld: React.FC<SetProps> = ({ variant, t }) => {
  const rand = rng(31 + variant * 97);
  const trees = Array.from({ length: 34 }, (_, i) => {
    const x = (rand() - 0.5) * 42, z = -18 + rand() * 38;
    const h = 3.8 + rand() * 3.8, r = 0.42 + rand() * 0.38;
    const breeze = Math.sin(t * 0.72 + i * 1.73) * 0.022;
    return <group key={i} position={[x, 0, z]}>
      <Cyl p={[0, h * 0.36, 0]} s={[r * 0.34, h * 0.72, r * 0.34]} c={i % 3 ? '#694631' : '#77523a'} />
      {/* The trunk stays rooted; only the canopy leans gently in the shared breeze. */}
      <group position={[0, h * 0.82, 0]} rotation={[0, 0, breeze]}>
        <Ball p={[0, 0, 0]} s={[r * 2.6, h * 0.31, r * 2.3]} c={['#315d42','#3d704b','#527b4e','#2c563d'][i % 4]} />
        <Ball p={[r * 0.9, h * 0.08, 0.12]} s={[r * 1.5, h * 0.23, r * 1.4]} c={['#3d704b','#527b4e','#315d42'][i % 3]} />
      </group>
    </group>;
  });
  return <group>
    <Ground c="#536d49" size={160} />
    <Box p={[0, 0.025, 1]} s={[5.4, 0.05, 44]} c="#b7a27b" />
    <Box p={[0, 0.035, 1]} r={0.13} s={[3.4, 0.055, 43]} c="#c8b48a" />
    {trees}
    {[-1,1].map((s) => <group key={s}>
      {Array.from({length: 8},(_,i)=><Ball key={i} p={[s*(3.7+i*0.9),0.48+(i%3)*0.08,-12+i*3.1]} s={[0.65,0.5,0.7]} c={i%2?'#496f43':'#577c4b'}/>)}
      <Box p={[s*8,0.03,-5]} s={[0.18,0.06,30]} c="#89765b" />
    </group>)}
    <Ball p={[-11,0.16,-8]} s={[2.1,0.18,1.5]} c="#536d72" />
    <Ball p={[12,0.2,-17]} s={[1.6,0.22,1.2]} c="#6b7471" />
  </group>;
};

export const BeachWorld: React.FC<SetProps> = ({ t }) => (
  <group>
    <Ground c="#d9c18d" size={180} />
    <Box p={[0,-0.02,-18]} s={[180,0.06,36]} c="#277a9a" />
    {/* Layered foam crests travel slowly toward shore instead of reading as a frozen ocean decal. */}
    {Array.from({ length: 7 }, (_, i) => {
      const phase = t * 0.72 + i * 0.88;
      const z = -15.2 + i * 0.67 + Math.sin(phase) * 0.24;
      const width = 0.075 + (0.035 * (0.5 + 0.5 * Math.sin(phase * 0.8)));
      return <Box key={i} p={[0, 0.038 + Math.sin(phase) * 0.003, z]} s={[180, 0.018, width]} c={i % 3 === 0 ? '#e8e6d4' : '#8fc6ca'} opacity={0.68} shadow={false} />;
    })}
    {[-1,1].map((side)=> <At key={side} p={[side*8,0,3]}>
      <Cyl p={[0,2.0,0]} r={[0,0,-side*0.12]} s={[0.19,4.1,0.19]} c="#8b6746" />
      <group position={[0, 4.0, 0]} rotation={[0, 0, Math.sin(t * 0.68 + side) * 0.025]}>
        {[-1,0,1].map((i)=><Cone key={i} p={[side*(0.7+Math.abs(i)*0.15),i*0.12,0]} r={[0,0,-side*0.8+i*0.25]} s={[0.55,2.2,0.24]} c="#34734d"/>)}
        <Cone p={[0,0.25,0]} s={[0.4,1.3,0.4]} c="#3d8157" />
      </group>
    </At>)}
    <At p={[-3,0,4]}>
      <Cyl p={[0,1.0,0]} s={[0.06,2,0.06]} c="#f2f0e8" />
      <Cone p={[0,2.0,0]} s={[1.35,0.26,1.35]} c="#e56b48" />
    </At>
    <At p={[3,0,5]}>
      <Chair p={[-0.65,0,0]} r={-0.15} c="#f0e6d5"/><Chair p={[0.65,0,0]} r={0.15} c="#f0e6d5"/>
      <Box p={[0,0.42,0]} s={[0.75,0.08,0.55]} c="#c28b54"/>
    </At>
    <Box p={[10,1.3,-4]} s={[2.2,2.6,0.2]} c="#f0e7d5" />
    <Sign p={[10,2.8,-3.88]} w={1.8} h={0.42} text="BEACH" bg="#17617b" />
    <Ball p={[0.3,1.1,-13.5+Math.sin(t*0.5)*0.12]} s={[0.25,0.11,0.1]} c="#f8efe2" />
  </group>
);

export const DesertWorld: React.FC<SetProps> = ({ variant }) => {
  const rand = rng(71 + variant * 41);
  const rocks = Array.from({length:22},(_,i)=>{
    const x=(rand()-0.5)*36,z=-18+rand()*38,s=0.5+rand()*1.6;
    return <Ball key={i} p={[x,s*0.36,z]} s={[s,s*0.72,s*0.86]} c={['#98714d','#a98058','#795d48','#b38a60'][i%4]} ico/>;
  });
  return <group>
    <Ground c="#c9a36b" size={170}/>
    {[-15,-9,-3,4,11].map((z,i)=><Ball key={z} p={[0,-0.25,z]} s={[24,1.1+i*0.12,3.5]} c={i%2?'#d6b27b':'#c39b62'}/>)}
    {rocks}
    {[-1,1].map((side)=><At key={side} p={[side*5,0,0]}>
      <Cyl p={[0,1.0,0]} s={[0.38,2,0.38]} c="#3f7547"/>
      <Cyl p={[side*0.48,1.45,0]} s={[0.22,0.95,0.22]} c="#3f7547"/>
      <Cyl p={[side*0.63,1.82,0]} s={[0.2,0.28,0.2]} c="#3f7547"/>
      <Cyl p={[-side*0.42,0.98,-0.02]} s={[0.22,0.8,0.22]} c="#3f7547"/>
      <Cyl p={[-side*0.53,1.3,-0.02]} s={[0.19,0.25,0.19]} c="#3f7547"/>
    </At>)}
    <At p={[0,0,-11]}>
      <Cone p={[0,2.8,0]} s={[3.2,5.6,3.2]} c="#a77b4e"/>
      <Cone p={[0,1.0,0]} s={[1.7,2.0,1.7]} c="#d5b37c"/>
    </At>
    <Ball p={[-13,7,-19]} s={[2.4,2.4,0.4]} c="#f4cb77" glow/>
  </group>;
};

export const MountainWorld: React.FC<SetProps> = ({ variant }) => (
  <group>
    <Ground c="#596c55" size={180}/>
    {[-16,-9,0,10,18].map((x,i)=><group key={x} position={[x,0,-17-(i%2)*5]}>
      <Cone p={[0,5+i%3,0]} s={[8+i%2*2,12+i%3*2,7]} c={i%2?'#66766d':'#718177'}/>
      <Cone p={[0,10+i%3,0]} s={[3.2,4.5,3.2]} c="#e6e9e4"/>
      <Ball p={[x*0.02,0.3,4]} s={[2.3,0.42,1.3]} c="#68705e"/>
    </group>)}
    <Box p={[0,0.04,2]} r={0.1} s={[3.2,0.08,36]} c="#b5a17f"/>
    {Array.from({length:18},(_,i)=><Ball key={i} p={[(i%2?1:-1)*(3.2+(i%5)*0.7),0.4,-12+i*1.6]} s={[0.8+(i%3)*0.3,0.5,0.7]} c="#68736a" ico/>)}
    <Cone p={[10,1.9,5]} s={[2.4,3.8,2.4]} c="#355f46"/>
  </group>
);

export const FarmWorld: React.FC<SetProps> = ({ variant, t }) => (
  <group>
    <Ground c="#82945b" size={170}/>
    <At p={[0,0,-9]}>
      <Box p={[0,1.8,0]} s={[8,3.6,5]} c="#a94e3b"/>
      <Cone p={[0,4.0,0]} r={[0,0,Math.PI/2]} s={[3.1,8.6,3.2]} c="#4c3940"/>
      <Box p={[0,1.1,2.57]} s={[1.9,2.2,0.12]} c="#63392f"/>
      <Box p={[-2,2.8,2.62]} s={[0.08,1.4,0.04]} c="#f0e0bd"/>
      <Box p={[2,2.8,2.62]} s={[0.08,1.4,0.04]} c="#f0e0bd"/>
    </At>
    <Cyl p={[7,2.4,-10]} s={[1.55,4.8,1.55]} c="#b9b7a2"/>
    <Cone p={[7,5.0,-10]} s={[1.7,0.65,1.7]} c="#8d4540"/>
    {Array.from({length:9},(_,i)=><group key={i}>
      {Array.from({length:10},(_,j)=><group key={j} position={[-13+i*3.2,0,1+j*2.8]} rotation={[0,0,Math.sin(t*0.82+i*1.17+j*0.63)*0.035]}>
        <Box p={[0,0.45,0]} s={[0.08,0.9,0.08]} c="#5f854a"/>
        <Ball p={[0,0.85,0]} s={[0.28,0.22,0.28]} c="#c4a74f"/>
      </group>)}
    </group>)}
    {[-1,1].map((side)=><Box key={side} p={[side*15,0.55,3]} s={[0.13,1.1,25]} c="#8b6846"/>)}
    <Sign p={[0,2.6,5.5]} w={2.2} h={0.55} text="FARM" bg="#5b3e31"/>
    <Ball p={[-10,1,8]} s={[1.1,1.0,1.0]} c="#3f7a45"/>
  </group>
);

// ------------------------------------ INDOOR WORLDS ------------------------------------
export const LaboratoryWorld: React.FC<SetProps> = ({ t }) => (
  <group>
    <RoomShell w={16} d={12} h={4.2} floor="#66717b" wall="#d6e0e4" ceiling="#aab8c0"/>
    {[-4,0,4].map((x,i)=><group key={x} position={[x,0,-5.82]}>
      <Window p={[0,2.65,0]} w={2.7} h={1.8} glass="#31516b" frame="#b9c7cc"/>
      <Ball p={[0.7,2.2,0.08]} s={[0.48,0.48,0.18]} c={i%2?'#5fc5d5':'#91d7d0'} glow/>
    </group>)}
    {[-4,0,4].map((x)=><At key={x} p={[x,0,-1.8]}><Table w={3.1} d={1.2} h={0.88} c="#c5cbd0"/><Box p={[0,1.35,-0.25]} s={[0.95,0.72,0.1]} c="#1c2c3c"/><Box p={[0,1.35,-0.18]} s={[0.82,0.58,0.02]} c="#45b9d2" glow/><Cyl p={[-0.85,1.15,0.1]} s={[0.16,0.58,0.16]} c="#b7d5df"/></At>)}
    <Sign p={[0,3.5,-5.72]} w={4.0} h={0.48} text="RESEARCH LAB" bg="#183349"/>
    <Box p={[-7.7,1.8,0]} s={[0.15,3.6,10]} c="#aab9c1"/>
    <Box p={[7.7,1.8,0]} s={[0.15,3.6,10]} c="#aab9c1"/>
    <Box p={[0,0.04,4.9]} s={[16,0.08,0.2]} c="#35a9c8" glow/>
    <Ball p={[0,1.1,1.2+Math.sin(t*0.7)*0.04]} s={[0.35,0.35,0.35]} c="#7ed5d8" glow/>
  </group>
);

export const AirportTerminalWorld: React.FC<SetProps> = ({ t }) => (
  <group>
    <RoomShell w={22} d={16} h={5.3} floor="#78818a" wall="#b9c7ce" ceiling="#e5e9e9"/>
    {[-8,-4,0,4,8].map((x)=><Window key={x} p={[x,3.1,-7.82]} w={3.5} h={3.6} glass="#5682a0" frame="#d7e0e5"/>)}
    <Sign p={[0,4.4,-7.7]} w={6.0} h={0.9} text="DEPARTURES  •  GATES" bg="#172f44" fg="#f5e8c9"/>
    {[-7,-3,1,5].map((x,i)=><At key={x} p={[x,0,-3]}><Box p={[0,1.15,0]} s={[2.7,2.3,1.1]} c="#c7d0d5"/><Box p={[0,2.45,-0.08]} s={[1.6,0.45,0.1]} c="#1b2b38"/><Box p={[0,2.45,-0.015]} s={[1.4,0.3,0.02]} c="#50b4cf" glow/><Sign p={[0,2.9,0.1]} w={1.3} h={0.22} text={`GATE ${i+1}`} bg="#1d384c"/></At>)}
    {[-5,0,5].map((x)=><At key={x} p={[x,0,3]}><Chair p={[-0.65,0,0]} c="#3d5566"/><Chair p={[0.65,0,0]} c="#3d5566"/><Box p={[0,0.65,0]} s={[0.12,1.3,0.12]} c="#8e9ba3"/></At>)}
    <Box p={[0,0.04,0.5]} s={[20,0.07,1.2]} c="#aeb8be"/>
    <Box p={[0,0.03,6.8]} s={[20,0.06,0.25]} c="#d3d8da"/>
    <Ball p={[7,1.0,5.8+Math.sin(t)*0.04]} s={[0.45,0.5,0.75]} c="#a64b3e"/>
  </group>
);

export const SubwayStationWorld: React.FC<SetProps> = ({ t }) => (
  <group>
    <Ground c="#303943" size={100}/>
    <Box p={[0,2.2,-8]} s={[18,4.4,0.25]} c="#52616a"/>
    {Array.from({length:8},(_,i)=><Box key={i} p={[-7+i*2,2.0,-7.82]} s={[1.6,3.5,0.06]} c={i%2?'#344b5b':'#3c5968'}/>)}
    <Box p={[0,0.08,1.2]} s={[18,0.16,7.6]} c="#777d83"/>
    <Box p={[0,0.21,-3.7]} s={[18,0.08,0.22]} c="#e5d18c"/>
    {[-2.5,2.5].map((z)=><group key={z}><Box p={[0,-0.12,z-3]} s={[18,0.18,0.16]} c="#9ea6aa"/><Box p={[0,-0.12,z+0.3]} s={[18,0.18,0.16]} c="#9ea6aa"/>{Array.from({length:18},(_,i)=><Box key={i} p={[-8.5+i, -0.22,z-1.35]} s={[0.12,0.12,2.2]} c="#6d7073"/>)}</group>)}
    <Box p={[0,1.85,-2.5]} s={[14,2.8,3.5]} c="#e0e2e1"/>
    {[-5,-1.5,2,5.5].map((x)=><group key={x}><Box p={[x,1.85,-0.7]} s={[0.1,2.2,0.08]} c="#354653"/><Box p={[x,1.9,0.42]} s={[0.11,2.15,0.07]} c="#354653"/></group>)}
    <Sign p={[0,3.6,-7.78]} w={5.4} h={0.65} text="CENTRAL STATION" bg="#173c52"/>
    <Box p={[0,3.9,4]} s={[18,0.15,0.18]} c="#e3c56e" glow/>
    <Ball p={[0,0.55,0.7+Math.sin(t*2)*0.025]} s={[0.18,0.18,0.18]} c="#d6d9db"/>
  </group>
);

export const OfficeTowerWorld: React.FC<SetProps> = ({ variant }) => (
  <group>
    <RoomShell w={18} d={14} h={4.6} floor="#555c67" wall="#8e9aa6" ceiling="#d1d7dc"/>
    {[-7,-3,1,5].map((x)=><Window key={x} p={[x,2.55,-6.82]} w={3.2} h={3.1} glass="#3e607f" frame="#aebbc7"/>)}
    <Sign p={[0,3.8,-6.7]} w={3.8} h={0.45} text="EXECUTIVE FLOOR" bg="#202a39"/>
    {[-6,-2,2,6].map((x,i)=><At key={x} p={[x,0,-1.8]}>
      <Table w={2.3} d={1.0} h={0.78} c="#684f3d"/>
      <Box p={[0,1.14,-0.24]} s={[0.75,0.52,0.05]} c="#1c2733"/>
      <Box p={[0,1.14,-0.19]} s={[0.65,0.4,0.02]} c={i%2?'#4e9dc3':'#5da9a3'} glow/>
      <Chair p={[0,0,0.9]} r={Math.PI} c="#333a48"/>
    </At>)}
    <At p={[0,0,3]}><Table w={5.4} d={1.8} h={0.82} c="#785d45"/><Chair p={[-2.5,0,1.3]}/><Chair p={[2.5,0,1.3]}/></At>
    {[-8,8].map((x)=><Box key={x} p={[x,1.2,0]} s={[0.12,2.4,13]} c="#c2c8cc"/>)}
    <Ball p={[6,1,5]} s={[0.55,0.8,0.5]} c="#3b7650"/>
  </group>
);

export const FactoryWorld: React.FC<SetProps> = ({ t }) => (
  <group>
    <RoomShell w={22} d={18} h={6} floor="#65686a" wall="#555c62" ceiling="#3f4850"/>
    {[-9,-3,3,9].map((x)=><Box key={x} p={[x,3, -7.5]} s={[0.25,6,0.25]} c="#7d858a"/>)}
    {[-9,-3,3,9].map((x)=><Box key={x} p={[x,3,7.5]} s={[0.25,6,0.25]} c="#7d858a"/>)}
    <Box p={[0,0.95,0]} s={[15,0.75,2.2]} c="#485058"/>
    <Box p={[0,1.37,0]} s={[15,0.08,2.3]} c="#a4a5a1"/>
    {Array.from({length:18},(_,i)=><Cyl key={i} p={[-7+i*0.82,0.55,0]} r={[Math.PI/2,0,0]} s={[0.32,2.25,0.32]} c="#41464c"/>)}
    {[-7,-3,3,7].map((x,i)=><At key={x} p={[x,0,-4]}>
      <Box p={[0,1.15,0]} s={[2.5,2.3,2.3]} c={i%2?'#75828a':'#8e7770'}/>
      <Box p={[0,2.4,0]} s={[1.5,0.22,1.5]} c="#d2a44f"/>
      <Cyl p={[0,2.75,0]} s={[0.08,0.5,0.08]} c="#44494d"/>
      <Ball p={[0,3.1,0]} s={[0.22,0.22,0.22]} c="#e6b44f" glow/>
    </At>)}
    {[-7,0,7].map((x)=><Box key={x} p={[x,4.8,0]} s={[0.12,0.12,15]} c="#e2ad43"/>)}
    <Sign p={[0,4.2,-7.3]} w={4} h={0.55} text="INDUSTRIAL WORKS" bg="#333b43"/>
    <Cyl p={[9,3,2]} s={[0.8,6,0.8]} c="#757d82"/>
    <Box p={[0,0.03,6.9]} s={[18,0.06,0.15]} c="#d3ac45"/>
  </group>
);

export const MuseumWorld: React.FC<SetProps> = ({ t }) => (
  <group>
    <RoomShell w={18} d={14} h={4.8} floor="#b5afa4" wall="#e7e2d7" ceiling="#d9d4ca"/>
    {[-6,-2,2,6].map((x,i)=><At key={x} p={[x,0,-2]}>
      <Box p={[0,0.65,0]} s={[1.65,1.3,1.65]} c="#d3cbbb"/>
      <Box p={[0,1.35,0]} s={[1.72,0.08,1.72]} c="#eee8dc"/>
      {i%2===0?<Ball p={[0,2.1,0]} s={[0.52,0.68,0.45]} c="#9b9a91"/>:<Cyl p={[0,2.0,0]} s={[0.46,1.2,0.46]} c="#8f928c"/>}
      <Box p={[0,2.8,0]} s={[0.9,0.06,0.9]} c="#b4aa98"/>
    </At>)}
    {[-7,7].map((x)=><At key={x} p={[x,2.2,-7.0]}><Box p={[0,0,0]} s={[2.2,3.8,0.08]} c="#d1c8b7"/><Box p={[0,0,0.06]} s={[1.9,3.5,0.02]} c="#54463d"/><Box p={[0,0,0.08]} s={[1.72,2.6,0.02]} c="#a9b1ad"/></At>)}
    <Sign p={[0,3.95,-6.86]} w={4.4} h={0.55} text="HISTORY GALLERY" bg="#4b4038"/>
    <Box p={[0,0.04,4]} s={[10,0.08,0.18]} c="#d5c6a9"/>
    <Ball p={[0,1.6,1.5+Math.sin(t*0.6)*0.03]} s={[0.28,0.28,0.28]} c="#e0c36f" glow/>
  </group>
);

export const SpaceStationWorld: React.FC<SetProps> = ({ t }) => (
  <group>
    <RoomShell w={14} d={16} h={4.2} floor="#313b50" wall="#3d4c65" ceiling="#202b3f"/>
    {[-5,-2,2,5].map((x,i)=><At key={x} p={[x,2.3,-7.65]}>
      <Cyl p={[0,0,0]} r={[Math.PI/2,0,0]} s={[0.85,0.16,0.85]} c="#a8b9c8"/>
      <Cyl p={[0,0,0.08]} r={[Math.PI/2,0,0]} s={[0.68,0.06,0.68]} c={i%2?'#3b8bb8':'#35768e'} glow/>
    </At>)}
    {[-5,5].map((x)=><Box key={x} p={[x,2,0]} s={[0.16,3.8,14]} c="#94a7b8"/>)}
    {[-4,0,4].map((z)=><Box key={z} p={[0,3.9,z]} s={[13,0.12,0.15]} c="#63a7c4" glow/>)}
    <At p={[0,0,-3]}><Box p={[0,1.2,0]} s={[5.8,2.4,0.6]} c="#566c86"/><Box p={[0,1.2,0.34]} s={[5.2,1.8,0.08]} c="#17334b"/><Box p={[0,1.2,0.4]} s={[4.8,1.4,0.02]} c="#2c8eae" glow/></At>
    <Sign p={[0,3.35,-7.45]} w={4.6} h={0.48} text="ORBITAL STATION" bg="#17243a"/>
    <Ball p={[0,0.95,2.5+Math.sin(t)*0.08]} s={[0.24,0.24,0.24]} c="#9fe4ef" glow/>
  </group>
);

export const UnderwaterWorld: React.FC<SetProps> = ({ t, variant }) => {
  const rand = rng(93 + variant * 19);
  const corals = Array.from({length:18},(_,i)=>{
    const x=(rand()-0.5)*30,z=-12+rand()*28,h=0.8+rand()*2.4;
    return <At key={i} p={[x,0,z]} r={[0,0,Math.sin(t * 0.55 + i * 1.4) * 0.025]}>
      <Cyl p={[0,h/2,0]} s={[0.16,h,0.16]} c={['#d35e70','#d58c51','#8b79b4','#df9a70'][i%4]}/>
      <Cyl p={[0.25,h*0.55,0]} r={[0,0,-0.6]} s={[0.12,h*0.6,0.12]} c={['#d35e70','#d58c51','#8b79b4'][i%3]}/>
      <Ball p={[0,h,0]} s={[0.35,0.35,0.35]} c="#e6aa83"/>
    </At>;
  });
  return <group>
    <Ground c="#315b66" size={140}/>
    <Box p={[0,-0.03,-20]} s={[140,0.06,36]} c="#235d7d"/>
    {corals}
    {Array.from({length:14},(_,i)=><Ball key={i} p={[(i%4-1.5)*3,1.2+(i%5)*0.8,-8+i*1.8+Math.sin(t+i)*0.15]} s={[0.07,0.07,0.07]} c="#a6dce7" glow/>)}
    {[-1,1].map((s)=><At key={s} p={[s*8 + Math.sin(t * 0.34 + s) * 1.1,0,-4 + Math.cos(t * 0.28 + s) * 0.45]}>
      <group rotation={[0, Math.sin(t * 0.8 + s) * 0.07, 0]}>
        <Ball p={[0,1.2 + Math.sin(t * 0.9 + s) * 0.12,0]} s={[1.5,0.55,0.5]} c="#e6a74f"/>
        <Cone p={[s*1.5,1.2,0]} r={[0,0,-s*1.35 + Math.sin(t * 3.2 + s) * 0.12]} s={[0.55,0.45,0.35]} c="#e6a74f"/>
        <Ball p={[s*0.35,1.3 + Math.sin(t * 0.9 + s) * 0.12,0.43]} s={0.08} c="#101b22"/>
      </group>
    </At>)}
    <Ball p={[-12,0.65,3]} s={[2.3,0.8,1.4]} c="#526f77"/>
    <Ball p={[12,0.5,10]} s={[1.8,0.6,2.1]} c="#476974"/>
  </group>;
};

// ------------------------------------ REGISTRATION PACK ------------------------------------
export const OUTDOOR_WORLD_SETS: Record<string, SetDef> = {
  forest: { component: ForestWorld, palette: 'day', marks: { clearing:[0,0,2], path:[0,0,12], creek:[-8,0,-7] }, shadowBox:28, description:'Temperate forest clearing with deterministic tree clusters, layered canopy, winding footpath, creek and boulders. Use for wilderness, discoveries and survival beats.' },
  beach: { component: BeachWorld, palette:'golden', marks:{ sand:[0,0,4], shoreline:[0,0,-8], palms:[-8,0,3], lookout:[10,0,-3] }, shadowBox:32, description:'Wide sandy beach with ocean plane, foam line, palms, umbrella, seating and beach sign. Keep characters on the sand unless a water action is explicit.' },
  desert: { component: DesertWorld, palette:'golden', marks:{ oasis:[0,0,2], cactusLeft:[-5,0,0], cactusRight:[5,0,0], ruins:[0,0,-11] }, shadowBox:32, description:'Open desert with layered dunes, rocks, two cacti and a distant stepped ruin/pyramid silhouette.' },
  mountains: { component: MountainWorld, palette:'day', marks:{ trail:[0,0,3], overlook:[0,0,-2], pine:[10,0,5] }, shadowBox:34, description:'Mountain valley with layered peaks, snow caps, foreground rocks and a climbing trail.' },
  farm: { component: FarmWorld, palette:'afternoon', marks:{ field:[0,0,4], barn:[0,0,-6], silo:[7,0,-10], crops:[0,0,13] }, shadowBox:30, description:'Rural farm with barn, silo, crop rows, fence and field-side tree.' },
  underwater: { component: UnderwaterWorld, palette:'night', marks:{ seabed:[0,0,4], coralLeft:[-8,0,1], coralRight:[8,0,-2] }, shadowBox:24, description:'Stylised underwater seabed with coral clusters, rocks, bubbles and fish silhouettes. This is a stylised underwater set, not a fluid simulation.' },
};

export const INDOOR_WORLD_SETS: Record<string, SetDef> = {
  laboratory: { component: LaboratoryWorld, palette:'interior', marks:{ center:[0,0,3], workbench:[0,0,-1.8], leftBench:[-4,0,-1.8], rightBench:[4,0,-1.8], observation:[0,0,-5.7] }, interior:true, room:ROOM(8,6,4.2), cameraBlockers:[{id:'lab-bench-left',center:[-4,0.9,-1.8],halfExtents:[1.55,0.7,0.6]},{id:'lab-bench-center',center:[0,0.9,-1.8],halfExtents:[1.55,0.7,0.6]},{id:'lab-bench-right',center:[4,0.9,-1.8],halfExtents:[1.55,0.7,0.6]}], shadowCenter:[0,1,0], shadowBox:12, description:'Modern research laboratory with glass observation windows, illuminated instrument screens, modular workbenches and a central research aisle.' },
  airportTerminal: { component: AirportTerminalWorld, palette:'interior', marks:{ concourse:[0,0,4], checkIn:[-5,0,-3], gate:[0,0,-6], seating:[0,0,3] }, interior:true, room:ROOM(11,8,5.3), shadowCenter:[0,1,0], shadowBox:18, description:'Modern airport terminal with tall glazing, departure board, check-in counters, gate markers, waiting seating and luggage-scale props.' },
  subwayStation: { component: SubwayStationWorld, palette:'interiorNight', marks:{ platform:[0,0,2], track:[0,0,-3], sign:[0,0,-7], center:[0,0,0] }, interior:true, room:ROOM(9,8,4.2), shadowCenter:[0,1,0], shadowBox:18, description:'Underground metro platform with tiled wall, train-side body, windows/doors, tracks, platform edge and station sign.' },
  officeTower: { component: OfficeTowerWorld, palette:'interior', marks:{ lobby:[0,0,4], deskLeft:[-6,0,-1.8], deskRight:[6,0,-1.8], boardroom:[0,0,3], window:[0,0,-6.8] }, interior:true, room:ROOM(9,7,4.6), shadowCenter:[0,1,0], shadowBox:18, description:'Executive high-rise office with skyline glazing, workstations, monitor screens and a central boardroom table.' },
  factory: { component: FactoryWorld, palette:'interiorNight', marks:{ aisle:[0,0,6], conveyor:[0,0,0], machineLeft:[-7,0,-4], machineRight:[7,0,-4], control:[0,0,-7] }, interior:true, room:ROOM(11,9,6), shadowCenter:[0,1,0], shadowBox:22, description:'Industrial factory floor with conveyor, rollers, production machines, overhead pipe/beam lines and control signage.' },
  museum: { component: MuseumWorld, palette:'interior', marks:{ gallery:[0,0,4], exhibitLeft:[-6,0,-2], exhibitRight:[6,0,-2], center:[0,0,1] }, interior:true, room:ROOM(9,7,4.8), shadowCenter:[0,1,0], shadowBox:18, description:'Quiet museum gallery with display pedestals, sculptural exhibits, wall panels and a clear central visitor aisle.' },
  spaceStation: { component: SpaceStationWorld, palette:'void', marks:{ corridor:[0,0,5], console:[0,0,-3], viewport:[0,0,-7], center:[0,0,1] }, interior:true, room:ROOM(7,8,4.2), shadowCenter:[0,1,0], shadowBox:14, description:'Futuristic orbital station corridor with illuminated viewport panels, control console, edge lighting and high-contrast metal surfaces.' },
};
