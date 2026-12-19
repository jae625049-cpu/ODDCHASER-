/**
 * ODDCHASER Integrated Production Systems v1
 * Deterministic shot-plan director. Only emits fields supported by src/types.ts;
 * authored explicit choices win. The hero's visual identity is never rewritten.
 */
const SHOT_ORDER = ['establishing','wide','full','medium','close','xclose','insert'];
const MOVES = {
  establishing:['craneUp','pullOut','truckL','truckR','drift'],
  wide:['track','truckL','truckR','orbitL','orbitR','craneUp','drift'],
  full:['track','truckL','truckR','orbitL','orbitR','drift'],
  medium:['pushIn','track','truckL','truckR','drift'],
  close:['pushIn','crashIn','drift'],
  xclose:['pushIn','crashIn','drift'],
  insert:['pushIn','craneDown','drift'],
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const norm=s=>String(s||'').toLocaleLowerCase();
const has=(s,re)=>re.test(norm(s));
const stable=(s)=>{let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const unique=a=>[...new Set(a)];
function moodOf(text){
  if(has(text,/(attack|chase|run|explode|crash|fight|يطارد|انفجار|يهرب|هجوم)/))return 'action';
  if(has(text,/(danger|threat|afraid|dark|secret|mystery|خطر|تهديد|خائف|سر|لغز)/))return 'tension';
  if(has(text,/(sad|grief|lost|cry|death|حزين|يبكي|فقد|موت)/))return 'sad';
  if(has(text,/(amazing|wonder|beautiful|space|discover|اكتشف|مذهل|الفضاء)/))return 'wonder';
  return 'curious';
}
function chooseSize(shot,i,previous){
  const text=shot.vo||'', actors=(shot.actors||[]).filter(a=>!a.hidden), crowd=Number(shot.crowd?.count||0);
  let desired=shot.camera?.shot;
  if(!desired || desired==='auto'){
    if(i===0 || (i>0 && shot.set!==previous?.set)) desired='establishing';
    else if(has(text,/(eye|hand|finger|key|button|detail|close|عين|يد|مفتاح|زر)/)) desired='insert';
    else if(has(text,/(whisper|realized|noticed|secret|shocked|فجأة|اكتشف|همس|صُدم)/)) desired='close';
    else if(crowd>=20 || actors.length>=3) desired='wide';
    else if(has(text,/(walk|move|run|chase|يدخل|يمشي|يجري|يطارد)/)) desired='full';
    else desired='medium';
  }
  if(previous?.camera?.shot===desired && !['establishing','wide'].includes(desired)){
    const at=SHOT_ORDER.indexOf(desired); desired=SHOT_ORDER[Math.min(5,Math.max(2,at+1))];
  }
  return desired;
}
function chooseMove(shot,size,i,previousMove){
  if(shot.camera?.move && shot.camera.move!=='auto')return shot.camera.move;
  const bank=MOVES[size]||MOVES.medium, seed=stable(`${shot.id||i}|${size}`);
  for(let n=0;n<bank.length;n++){const move=bank[(seed+n)%bank.length];if(move!==previousMove)return move;}
  return bank[seed%bank.length];
}
function enrichShot(shot,i,previous,identity,events){
  if(shot.kind==='card')return shot;
  const text=shot.vo||'', mood=moodOf(text), actors=(shot.actors||[]).filter(a=>!a.hidden);
  const next={...shot,actors:actors.map(a=>({...a}))};
  // Character identity: stable IDs and authored cast/outfit are retained; hero is a protected design.
  for(const a of next.actors){
    identity[a.id]??={firstSeenShot:i+1, appearances:0};
    identity[a.id].appearances++;
    if(a.id==='hero') identity[a.id].protectedHeroDesign=true;
    if(!a.acting) a.acting={mode:'auto',role:a.id==='hero'?'hero':'bystander',intensity:'natural'};
  }
  // Interaction: establish eyelines between present characters only when no authored eyeline exists.
  if(next.actors.length>1){
    const lead=next.actors.find(a=>a.id==='hero')||next.actors[0];
    for(const a of next.actors) if(a.id!==lead.id && a.look===undefined) a.look=lead.id;
    if(lead.look===undefined && next.actors.length===2) lead.look=next.actors[1].id;
  }
  const size=chooseSize(next,i,previous);
  const move=chooseMove(next,size,i,previous?.camera?.move);
  next.camera={...(next.camera||{}),shot:size,move:next.camera?.move==='auto'||!next.camera?.move?move:next.camera.move};
  // Mood/lighting: explicit grade always wins. Existing particle cues are preserved.
  next.fx={...(next.fx||{})};
  if(!next.fx.grade || next.fx.grade==='none'){
    const grade={action:'danger',tension:'cool',sad:'desat',wonder:'dream',curious:'warm'}[mood];
    if(grade && mood!=='curious')next.fx.grade=grade;
  }
  if(mood==='action' && next.fx.shake===undefined)next.fx.shake=0.18;
  if(mood==='tension' && next.fx.vignette===undefined)next.fx.vignette=0.22;
  if(!Object.keys(next.fx).length)delete next.fx;
  // Environment continuity: do not teleport sets; record meaningful transitions.
  if(previous && previous.set!==next.set) events.push({shot:i+1,type:'environment-transition',from:previous.set,to:next.set,mood});
  // Secondary motion is delegated to the existing actor runtime's auto acting system;
  // don't inject unknown pose IDs or overwrite authored pose/face tracks.
  if(next.actors.some(a=>a.acting?.mode==='auto')) events.push({shot:i+1,type:'procedural-performance-enabled',actors:next.actors.filter(a=>a.acting?.mode==='auto').map(a=>a.id)});
  // Visual information: keep authored overlays; add concise location labels only on actual transitions.
  if((!previous || previous.set!==next.set) && !next.overlays?.some(o=>o.type==='label')){
    next.overlays=[...(next.overlays||[]),{type:'label',text:String(next.set).replace(/([A-Z])/g,' $1').toUpperCase(),corner:'bl',at:0.35,until:2.1}];
  }
  // Crowd safety: crowd stays background-only and count remains inside renderer clamp.
  if(next.crowd) next.crowd={...next.crowd,count:clamp(Math.round(Number(next.crowd.count)||0),0,120),scale:clamp(Number(next.crowd.scale)||1,0.92,1.08)};
  return next;
}
export function applyProductionSystems(episode){
  if(!episode||!Array.isArray(episode.shots)||!episode.shots.length)throw new Error('Production systems require non-empty episode.shots');
  const identity={},events=[],shots=[];
  let previous=null;
  for(let i=0;i<episode.shots.length;i++){
    const s=enrichShot(episode.shots[i],i,previous,identity,events);
    shots.push(s); if(s.kind!=='card')previous=s;
  }
  const report={
    version:'1.0.0',deterministic:true,systems:[
      'story-progression-signals','character-identity-continuity','character-eyelines',
      'cinematic-camera-coverage','environment-transition-tracking','visual-location-labels',
      'crowd-safety','mood-lighting-grading','procedural-acting-delegation','retention-variety'
    ],
    shotCount:shots.length,identity,events,
    limitations:[
      'Story causality is signalled and audited, not rewritten; authored script remains authoritative.',
      'Wardrobe identity uses episode.cast and authored actor IDs; no automatic costume invention.',
      'Audio/lip sync requires voice word-timing metadata; this pass preserves existing talk cues and does not fabricate phonemes.',
      'Environment geometry changes only through registered sets and authored props; no unregistered assets are invented.'
    ],
    humanReviewRequired:true
  };
  return {...episode,shots,production:{...(episode.production||{}),integratedSystemsVersion:'1.0.0',integratedSystems:report.systems},productionSystemsReport:report};
}
