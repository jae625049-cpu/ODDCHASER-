import assert from 'node:assert/strict';
import { analyzeRetention } from '../production/lib/retention-director.mjs';

const variedEpisode = {
  slug:'retention-fixture',
  shots:[
    {id:'s1',set:'city',vo:'Suddenly the entire city stopped. What happened?',actors:[{id:'hero'}],camera:{shot:'wide',move:'craneUp'},crowd:{count:12},props:[{type:'clock'}],overlays:[{type:'title',big:'TIME STOPPED'}]},
    {id:'s2',set:'city',vo:'He discovered a secret behind the frozen traffic.',actors:[{id:'hero'},{id:'stranger'}],camera:{shot:'medium',move:'track'},fx:{particles:'rain'}},
    {id:'s3',set:'alley',vo:'But then a sound came from the darkness.',actors:[{id:'hero'}],camera:{shot:'close',move:'pushIn'},overlays:[{type:'caption',text:'A sound'}]},
    {id:'s4',set:'rooftop',vo:'He decided to find the source before it was too late.',actors:[{id:'hero'}],camera:{shot:'insert',move:'orbitR'},props:[{type:'phone'}]},
  ],
};
const timing = {shots:[{dur:4},{dur:5},{dur:4},{dur:5}]};
const report = analyzeRetention(variedEpisode,timing);
assert.equal(report.shotCount,4);
assert.equal(report.score.scale,100);
assert.equal(report.dimensions.openingHook.signals.includes('suddenly'),true);
assert.ok(report.dimensions.visualVariety.shotSizes.length >= 3);
assert.ok(report.dimensions.worldBuilding.environments.length >= 2);
assert.equal(report.dimensions.pacing.durationKnown,true);
assert.equal(report.dimensions.pacing.totalSeconds,18);
assert.equal(report.summary.requiresHumanReview,true);
assert.throws(()=>analyzeRetention({shots:[]}),/non-empty shots array/);

const repetitive = {slug:'repeat',shots:Array.from({length:8},(_,i)=>({
  id:`r${i}`,set:'room',vo:'A person waits.',actors:[{id:'hero'}],camera:{shot:'medium',move:'static'}
}))};
const low = analyzeRetention(repetitive);
assert.ok(low.dimensions.visualVariety.repeatedShotSizeRuns.length > 0);
assert.ok(low.findings.some(f=>f.code==='opening-hook'));
assert.equal(low.dimensions.pacing.durationKnown,false);
console.log('RETENTION DIRECTOR SELFTEST: PASS | opening hook | shot/camera variety | world building | pacing | non-mutating diagnostics');
