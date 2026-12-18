import type { Vec3 } from '../../types';
export type SceneKind='class'|'assembly'|'cafeteria'|'hallway'|'library'|'family'|'office'|'public';
export type PopulationRole='teacher'|'student'|'staff'|'visitor'|'family'|'background';
export type PopulationActor={id:string;role:PopulationRole;pos:Vec3;rot:number;scale:number;variant:number};
export type PopulationSpec={kind:SceneKind;count?:number;seed?:number;center?:Vec3;radiusX?:number;radiusZ?:number;reserved?:Vec3[]};
function rng(seed:number){let s=(seed>>>0)||1;return()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);}
const ROLE:Record<SceneKind,PopulationRole[]>={class:['teacher','student'],assembly:['staff','student'],cafeteria:['staff','student'],hallway:['student','student'],library:['staff','student'],family:['family'],office:['staff','visitor'],public:['visitor','background']};
const d2=(a:Vec3,b:Vec3)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
/** Deterministic actor staging with reserved-space and minimum-spacing checks. */
export function planScenePopulation(spec:PopulationSpec):PopulationActor[]{
 const count=Math.max(0,Math.min(120,Math.floor(spec.count??12))), rand=rng(spec.seed??73), center=spec.center??[0,0,0], rx=Math.max(1,spec.radiusX??5), rz=Math.max(1,spec.radiusZ??4), reserved=spec.reserved??[], out:PopulationActor[]=[];
 for(let i=0;i<count;i++){let chosen:Vec3|undefined; for(let attempt=0;attempt<48;attempt++){const x=center[0]+(rand()-.5)*2*rx,z=center[2]+(rand()-.5)*2*rz,p:Vec3=[x,center[1],z];if(reserved.some(q=>d2(p,q)<1.15)||out.some(q=>d2(p,q.pos)<.72))continue;chosen=p;break;} if(!chosen)continue;const roles=ROLE[spec.kind];out.push({id:`${spec.kind}-${i+1}`,role:roles[i%roles.length],pos:chosen,rot:(rand()-.5)*Math.PI*2,scale:.88+rand()*.2,variant:Math.floor(rand()*8)});}
 return out;
}
