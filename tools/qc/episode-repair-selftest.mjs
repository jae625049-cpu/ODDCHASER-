#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repairEpisode } from '../production/repair-episode.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const library=JSON.parse(fs.readFileSync(path.join(ROOT,'data/engine/universal-library.json'),'utf8'));
const presets=JSON.parse(fs.readFileSync(path.join(ROOT,'data/engine/environment-presets.json'),'utf8'));
const sample={fps:24,shots:[{set:'city',time:'not-a-palette',actors:[{id:'hero'}],camera:{shot:'extremeWide',move:'auto',pos:[0,2,8],look:[0,1,0]}}]};
const result=repairEpisode(sample,{library,presets});
const expected=['Set episode.fps to 60','Added a non-service master-audio voice ID; no audio was generated or modified','shot 1: palette not-a-palette -> registered default afternoon for city','shot 1: camera shot extremeWide -> medium','shot 1: auto camera with explicit placement/path -> static'];
const failed=expected.filter(x=>!result.repairs.includes(x));
if(failed.length||result.blockers.length||result.episode.fps!==60||result.episode.shots[0].camera.move!=='static'){
 console.error('EPISODE REPAIR SELFTEST — FAIL',JSON.stringify({failed,repairs:result.repairs,blockers:result.blockers},null,2));process.exit(1);
}
const unsafe=repairEpisode({fps:60,voice:{id:'x'},shots:[{set:'not-a-set',actors:[{id:'unknown'}],props:[{type:'unknown'}]}]},{library,presets});
if(unsafe.blockers.length!==3){console.error('EPISODE REPAIR SELFTEST — FAIL: unsafe IDs were not surfaced as blockers');process.exit(1);}
console.log('EPISODE REPAIR SELFTEST — PASS | safe structural repairs applied; unknown story IDs left untouched');
