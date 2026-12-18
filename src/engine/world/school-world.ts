import type { Vec3 } from '../../types';

export type SchoolZone = 'hallway' | 'classroom' | 'library' | 'cafeteria' | 'scienceLab' | 'gym' | 'campus';
export type SchoolFixture = { id: string; kind: 'locker'|'desk'|'chair'|'bookshelf'|'table'|'labBench'|'bleacher'|'tree'|'lamp'|'noticeBoard'; pos: Vec3; rot: number; scale: Vec3; interactable?: boolean };
export type SchoolPlan = { zone: SchoolZone; bounds: { width:number; depth:number; height:number }; fixtures: SchoolFixture[]; marks: Record<string,Vec3>; crowd: { count:number; width:number; depth:number; activity:'idle'|'walk'; seed:number } };
const fixture=(id:string,kind:SchoolFixture['kind'],x:number,y:number,z:number,sx:number,sy:number,sz:number,rot=0):SchoolFixture=>({id,kind,pos:[x,y,z],rot,scale:[sx,sy,sz],interactable:['locker','desk','bookshelf','labBench','noticeBoard'].includes(kind)});
/** Deterministic, episode-independent school layout planner. Coordinates are metres, Y-up. */
export function buildSchoolPlan(zone:SchoolZone, seed=31):SchoolPlan {
  const fixtures:SchoolFixture[]=[]; const marks:Record<string,Vec3>={entrance:[0,0,5],center:[0,0,0],teacher:[0,0,-3]};
  if(zone==='hallway') { for(let side of [-1,1]) for(let i=0;i<9;i++) fixtures.push(fixture(`locker-${side}-${i}`,'locker',side*4.6,1.05,-5+i*1.25,.82,2.1,.52,side<0?Math.PI/2:-Math.PI/2)); for(let i=0;i<5;i++) fixtures.push(fixture(`lamp-${i}`,'lamp',0,3.05,-4+i*2,1.1,.12,.35)); fixtures.push(fixture('notice-board','noticeBoard',-4.85,1.65,2,1.1,1.1,.12)); marks.locker=[-4.0,0,0]; marks.intersection=[0,0,-3]; }
  if(zone==='classroom') { for(let r=0;r<4;r++) for(let c=0;c<5;c++) fixtures.push(fixture(`desk-${r}-${c}`,'desk',-3.6+c*1.8,.72,-2.7+r*1.55,1.15,.12,.72)); marks.teacher=[-4.5,0,-4]; marks.board=[0,0,-4.7]; }
  if(zone==='library') { for(let side of [-1,1]) for(let row=0;row<4;row++) fixtures.push(fixture(`shelf-${side}-${row}`,'bookshelf',side*4.1,1.35,-4.2+row*2.8,.65,2.7,2.3,side<0?Math.PI/2:-Math.PI/2)); for(let row=0;row<2;row++) for(let c=0;c<3;c++) fixtures.push(fixture(`reading-${row}-${c}`,'table',-2.2+c*2.2,.74,-1.5+row*3.1,1.55,.12,.85)); marks.reading=[0,0,1.2]; marks.checkout=[0,0,-4.6]; }
  if(zone==='cafeteria') { for(let r=0;r<3;r++) for(let c=0;c<2;c++) fixtures.push(fixture(`lunch-table-${r}-${c}`,'table',c?3:-3,.75,-3+r*2.6,3.4,.12,.9)); marks.serving=[4.8,0,-3.8]; marks.aisle=[0,0,0]; }
  if(zone==='scienceLab') { for(let r=0;r<2;r++) for(let c=0;c<3;c++) fixtures.push(fixture(`lab-bench-${r}-${c}`,'labBench',-3.2+c*3.2,.82,-2+r*3.2,2.5,.14,1.05)); marks.teacher=[0,0,-4.4]; marks.sink=[4.3,0,2.8]; }
  if(zone==='gym') { for(let r=0;r<5;r++) fixtures.push(fixture(`bleacher-${r}`,'bleacher',0,.45+r*.42,-4+r*.72,8,.3,.65)); marks.court=[0,0,1.8]; marks.entrance=[-5,0,5]; }
  if(zone==='campus') { for(let side of [-1,1]) for(let i=0;i<5;i++) fixtures.push(fixture(`campus-tree-${side}-${i}`,'tree',side*(5.2+(i%2)*.7),0,-5+i*2.5,1.1,2.8,1.1)); fixtures.push(fixture('campus-notice','noticeBoard',0,1.5,-6,1.8,1.8,.18)); marks.path=[0,0,4]; marks.garden=[5,0,-1]; }
  const width=zone==='gym'?20:zone==='campus'?18:12, depth=zone==='campus'?18:12;
  return {zone,bounds:{width,depth,height:zone==='gym'?7:3.4},fixtures,marks,crowd:{count:zone==='campus'?28:zone==='hallway'?16:zone==='gym'?36:12,width:width*.72,depth:depth*.55,activity:zone==='hallway'||zone==='campus'?'walk':'idle',seed}};
}
