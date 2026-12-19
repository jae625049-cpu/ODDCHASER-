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
function actingRoleOf(id){
  const key=norm(id).replace(/[^a-z-]/g,'');
  if(/merchant|seller|vendor|shopkeeper/.test(key))return 'merchant';
  if(/parent|mother|father/.test(key))return 'parent';
  if(/doctor|nurse|medic|surgeon/.test(key))return 'medical';
  if(/patient-child|sick-child|child-patient/.test(key))return 'patient-child';
  if(/hospital|staff|paramedic/.test(key))return 'hospital-staff';
  if(/customer|buyer|client/.test(key))return 'customer';
  return 'bystander';
}
function moodOf(text){
  if(has(text,/(attack|chase|run|explode|crash|fight|يطارد|انفجار|يهرب|هجوم)/))return 'action';
  if(has(text,/(danger|threat|afraid|dark|secret|mystery|خطر|تهديد|خائف|سر|لغز)/))return 'tension';
  if(has(text,/(sad|grief|lost|cry|death|حزين|يبكي|فقد|موت)/))return 'sad';
  if(has(text,/(amazing|wonder|beautiful|space|discover|اكتشف|مذهل|الفضاء)/))return 'wonder';
  return 'curious';
}
function beatOf(text,index,total){
  if(has(text,/(finally|at last|saved|escaped|solved|safe again|نجح|أخيراً|في النهاية|انتهى الخطر)/))return 'resolution';
  if(has(text,/(final battle|showdown|the last|must choose|no way out|the end|المواجهة الأخيرة|المعركة|لا مفر)/))return 'climax';
  if(has(text,/(but then|however|instead|betrayed|not what|revealed that|لكن فجأة|اتضح أن|خيانة)/))return 'reversal';
  if(has(text,/(suddenly|for the first time|discovered|found out|began|appeared|فجأة|اكتشف|ظهر|بدأ)/))return 'inciting-incident';
  if(has(text,/(more|again|another|closer|worse|increased|growing|countdown|أكثر|مجدداً|يزداد|العد التنازلي)/))return 'escalation';
  return index===0?'hook-or-setup':index===total-1?'closing-beat':'development';
}
const BEAT_TENSION={'hook-or-setup':2,'inciting-incident':3,development:2,escalation:3,reversal:4,climax:5,resolution:1,'closing-beat':2};
function progressionFor(shot,index,total){
  const text=shot.vo||'',beat=beatOf(text,index,total);
  const causal=has(text,/(because|therefore|so that|as a result|which meant|but then|until|because of|بسبب|لذلك|ونتيجة|حتى)/);
  const evidence=[];
  if(has(text,/(because|بسبب)/))evidence.push('cause');
  if(has(text,/(therefore|as a result|لذلك|ونتيجة)/))evidence.push('consequence');
  if(has(text,/(but then|however|instead|لكن|وفجأة)/))evidence.push('turn');
  if(has(text,/(finally|at last|أخيراً|في النهاية)/))evidence.push('payoff');
  return {shot:index+1,beat,tension:BEAT_TENSION[beat],causalLinkSignal:causal,evidence};
}
function chooseSize(shot,i,previous,generatedPlan,beat,recentSizes=[]){
  const text=shot.vo||'', actors=(shot.actors||[]).filter(a=>!a.hidden), crowd=Number(shot.crowd?.count||0);
  let desired=shot.camera?.shot;
  if(generatedPlan){
    if(i===0 || (i>0 && shot.set!==previous?.set)) desired='establishing';
    else if(beat==='climax' || beat==='reversal' || has(text,/(whisper|realized|noticed|secret|shocked|فجأة|اكتشف|همس|صُدم)/)) desired='close';
    else if(has(text,/(eye|hand|finger|key|button|detail|عين|يد|مفتاح|زر)/)) desired='insert';
    else if(crowd>=20 || actors.length>=3) desired='wide';
    else if(actors.some(a=>a.path?.length) && has(text,/(walk|move|run|chase|fight|يدخل|يمشي|يجري|يطارد|يقاتل)/)) desired='full';
    else if(has(text,/(talk|said|asked|replied|conversation|قال|سأل|أجاب|تحدث)/)) desired='medium';
    // Never invent a full-body or wide shot for a lone static actor: those sizes need real
    // blocking or a crowd/world anchor or the hero's feet can drift out of frame at cut-in.
    else desired=['medium','close','medium','medium','close'][i%5];
  }else if(!desired || desired==='auto'){
    if(i===0 || (i>0 && shot.set!==previous?.set)) desired='establishing';
    else if(has(text,/(eye|hand|finger|key|button|detail|close|عين|يد|مفتاح|زر)/)) desired='insert';
    else if(has(text,/(whisper|realized|noticed|secret|shocked|فجأة|اكتشف|همس|صُدم)/)) desired='close';
    else if(crowd>=20 || actors.length>=3) desired='wide';
    else if(has(text,/(walk|move|run|chase|يدخل|يمشي|يجري|يطارد)/)) desired='full';
    else desired='medium';
  }
  // Avoid monotonous coverage across a run of shots, not just an immediate duplicate.
  // Keep semantic priorities (establishing for a new set, insert for story details) intact.
  const recent = recentSizes.slice(-2);
  if (recent.length === 2 && recent.every(size => size === desired) &&
      !['establishing','wide','insert'].includes(desired)) {
    const alternatives = desired === 'close' ? ['medium','xclose','full'] :
      desired === 'medium' ? ['close','full','wide'] :
      desired === 'full' ? ['wide','medium','close'] : ['medium','close','wide'];
    desired = alternatives.find(candidate => !recent.includes(candidate)) || alternatives[0];
  } else if (previous?.camera?.shot===desired && !['establishing','wide','insert'].includes(desired)) {
    const alternatives = desired === 'close' ? ['medium','xclose','full'] :
      desired === 'medium' ? ['close','full','wide'] :
      desired === 'full' ? ['wide','medium','close'] : ['medium','close','wide'];
    desired = alternatives.find(candidate => candidate !== previous.camera.shot) || desired;
  }
  return desired;
}
function chooseMove(shot,size,i,recentMoves=[]){
  if(shot.camera?.move && shot.camera.move!=='auto')return shot.camera.move;
  const bank=MOVES[size]||MOVES.medium, seed=stable(`${shot.id||i}|${size}`);
  const recent = new Set(recentMoves.slice(-2));
  for(let n=0;n<bank.length;n++){const move=bank[(seed+n)%bank.length];if(!recent.has(move))return move;}
  for(let n=0;n<bank.length;n++){const move=bank[(seed+n)%bank.length];if(move!==recentMoves.at(-1))return move;}
  return bank[seed%bank.length];
}
function enrichShot(shot,i,previous,identity,events,generatedPlan,total,progression,recentSizes,recentMoves){
  if(shot.kind==='card')return shot;
  const text=shot.vo||'', mood=moodOf(text), actors=(shot.actors||[]).filter(a=>!a.hidden), beat=progression.beat;
  const next={...shot,actors:actors.map(a=>({...a}))};
  // Character identity: stable IDs and authored cast/outfit are retained; hero is a protected design.
  for(const a of next.actors){
    identity[a.id]??={firstSeenShot:i+1, appearances:0};
    identity[a.id].appearances++;
    if(a.id==='hero') identity[a.id].protectedHeroDesign=true;
    if(!a.acting) a.acting={mode:'auto',role:a.id==='hero'?'hero':actingRoleOf(a.id),intensity:'natural'};
  }
  // Interaction: establish eyelines between present characters only when no authored eyeline exists.
  if(next.actors.length>1){
    const lead=next.actors.find(a=>a.id==='hero')||next.actors[0];
    for(const a of next.actors) if(a.id!==lead.id && a.look===undefined) a.look=lead.id;
    if(lead.look===undefined && next.actors.length===2) lead.look=next.actors[1].id;
  }
  const size=chooseSize(next,i,previous,generatedPlan,beat,recentSizes);
  const move=chooseMove(next,size,i,recentMoves);
  next.camera={...(next.camera||{}),shot:size,move:next.camera?.move==='auto'||!next.camera?.move?move:next.camera.move};
  // Auto-generated two/three-person scenes are framed as a group, not around the hero alone.
  if(generatedPlan && next.actors.length>1 && (!next.camera.target || next.camera.target==='hero')){
    next.camera.target=next.actors.slice(0,3).map(a=>a.id);
  }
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
  if(previous && (previous.time||'')!==(next.time||'')) events.push({shot:i+1,type:'environment-state-transition',set:next.set,from:previous.time||'default',to:next.time||'default'});
  events.push({shot:i+1,type:'story-beat',beat,tension:progression.tension,causalLinkSignal:progression.causalLinkSignal});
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
  const identity={},events=[],shots=[],progression=[];
  const total=episode.shots.length;
  const generatedPlan=String(episode.production?.generatedBy||'').includes('story director v2');
  let previous=null;
  const recentSizes=[],recentMoves=[];
  for(let i=0;i<total;i++){
    const shot=episode.shots[i];
    const beat=shot.kind==='card'?{shot:i+1,beat:'card',tension:0,causalLinkSignal:false,evidence:[]}:progressionFor(shot,i,total);
    progression.push(beat);
    const s=enrichShot(shot,i,previous,identity,events,generatedPlan,total,beat,recentSizes,recentMoves);
    shots.push(s); if(s.kind!=='card'){previous=s;recentSizes.push(s.camera?.shot||'medium');recentMoves.push(s.camera?.move||'static');}
  }
  for(const [id,member] of Object.entries(episode.cast||{})){
    identity[id]??={firstSeenShot:null,appearances:0};
    identity[id].castIdentity={name:member.name||id,top:member.top||'none',topColor:member.topColor||null,accent:member.accent||null,bottom:member.bottom||'none',bottomColor:member.bottomColor||null,shoes:member.shoes||null,hat:member.hat||'none',hair:member.hair||'none',height:member.height||1,build:member.build||1};
    if(id==='hero')identity[id].protectedHeroDesign=true;
  }
  const report={
    version:'1.2.0',deterministic:true,systems:[
      'story-progression-and-cause-effect-audit','character-identity-continuity','character-interaction-eyelines',
      'cinematic-camera-coverage','dynamic-environment-state-transitions','visual-information-overlays',
      'crowd-intelligence-safety','lighting-and-atmosphere-grading','secondary-character-motion',
      'retention-pacing-variety','word-aligned-audio-visual-sync'
    ],
    shotCount:shots.length,identity,events,storyProgression:{beats:progression,tensionCurve:progression.map(x=>x.tension),causalLinks:progression.filter(x=>x.causalLinkSignal).map(x=>x.shot)},
    limitations:[
      'Story causality is signalled and audited, not rewritten; authored script remains authoritative.',
      'Wardrobe identity uses episode.cast and authored actor IDs; no automatic costume invention.',
      'Word-timed talk envelopes require timing.json word alignments and speakerActor (or a non-narrator who matching an actor ID); exact phoneme visemes require phoneme-level alignment.',
      'Environment geometry changes only through registered sets and authored props; no unregistered assets are invented.'
    ],
    humanReviewRequired:true
  };
  return {...episode,shots,production:{...(episode.production||{}),integratedSystemsVersion:'1.2.0',integratedSystems:report.systems},productionSystemsReport:report};
}
