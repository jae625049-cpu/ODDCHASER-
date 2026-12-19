import assert from 'node:assert/strict';
import { applyProductionSystems } from '../production/lib/production-systems.mjs';
const input={slug:'systems-fixture',production:{generatedBy:'ODDCHASER story director v2'},cast:{hero:{name:'ODDCHASER Hero',top:'none',height:1}},shots:[
 {id:'a',set:'city',vo:'Suddenly the danger begins and he runs.',actors:[{id:'hero'},{id:'friend'}],camera:{move:'auto',shot:'medium'},crowd:{count:300,scale:0.4}},
 {id:'b',set:'city',vo:'He notices a secret key in the dark.',actors:[{id:'hero'},{id:'friend'}],camera:{move:'auto'}},
 {id:'c',set:'city',vo:'People stand perfectly still.',actors:[{id:'hero'}],camera:{move:'auto'}},
 {id:'d',set:'laboratory',vo:'The experiment reveals a beautiful discovery.',actors:[{id:'hero'}],camera:{move:'auto'}},
 {id:'e',set:'laboratory',vo:'The final battle begins. There is no way out.',actors:[{id:'hero'},{id:'friend'}],camera:{move:'auto'}}
]};
const out=applyProductionSystems(input);
assert.equal(out.shots.length,5);
assert.equal(out.shots[0].actors[0].id,'hero');
assert.equal(out.productionSystemsReport.identity.hero.protectedHeroDesign,true);
assert.equal(out.shots[0].actors[1].look,'hero');
assert.deepEqual(out.shots[0].camera.target,['hero','friend'],'group scenes should be framed around all visible principals');
assert.equal(out.shots[0].crowd.count,120);
assert.equal(out.shots[0].crowd.scale,0.92);
assert.ok(out.shots[0].fx.grade==='danger');
assert.equal(out.shots[0].camera.shot,'establishing');
assert.ok(out.shots[3].overlays.some(o=>o.type==='label'));
assert.ok(!['wide','full'].includes(out.shots[2].camera.shot),'single static character must not receive an unsupported wide/full frame');
assert.ok(out.productionSystemsReport.events.some(e=>e.type==='environment-transition'));
assert.equal(out.productionSystemsReport.identity.hero.castIdentity.top,'none');
assert.equal(out.productionSystemsReport.storyProgression.beats.length,5);
assert.ok(out.productionSystemsReport.storyProgression.beats.some(b=>b.beat==='climax'));
assert.ok(out.productionSystemsReport.events.some(e=>e.type==='story-beat'));

// Repeated framing/movement should be actively diversified over a short run.
const coverageFixture={production:{generatedBy:'ODDCHASER story director v2'},shots:Array.from({length:7},(_,i)=>({
 id:`coverage-${i}`,set:'city',vo:'A person waits quietly.',actors:[{id:'hero'}],
 camera:{shot:'medium',move:'auto'}
}))};
const coverage=applyProductionSystems(coverageFixture).shots;
assert.ok(new Set(coverage.slice(2,6).map(s=>s.camera.shot)).size>=2,
 'generated coverage must not remain stuck on one shot size');
assert.ok(new Set(coverage.slice(2,6).map(s=>s.camera.move)).size>=2,
 'generated coverage must vary camera movement across a run');

assert.deepEqual(applyProductionSystems(input).shots,out.shots);
assert.throws(()=>applyProductionSystems({shots:[]}),/non-empty/);
console.log('INTEGRATED PRODUCTION SYSTEMS SELFTEST: PASS | identity | interaction | camera | environment | visual info | crowd | lighting | deterministic');
