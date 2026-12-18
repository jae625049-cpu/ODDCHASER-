#!/usr/bin/env node
// Maps visual-review timestamps to authored episode shots and creates safe, human-reviewed repair jobs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const [slug,reviewArg,outArg]=process.argv.slice(2);
if(!slug||!reviewArg){console.error('Usage: npm run ai:repair-plan -- <episode-slug> <claude-visual-review.json> [output.json]');process.exit(2)}
if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw new Error('Invalid episode slug.');
const episodeDir=path.join(ROOT,'public','episodes',slug);
const episode=JSON.parse(fs.readFileSync(path.join(episodeDir,'episode.json'),'utf8'));
const timing=JSON.parse(fs.readFileSync(path.join(episodeDir,'timing.json'),'utf8'));
const raw=JSON.parse(fs.readFileSync(path.resolve(reviewArg),'utf8'));
const review=raw.review||raw;
if(!Array.isArray(review.issues))throw new Error('Review JSON must contain an issues array.');
const shots=timing.shots||[];
const jobs=review.issues.map((issue,index)=>{
  const t=Number(issue.timeSeconds);
  if(!Number.isFinite(t)||t<0)return {issueIndex:index,category:issue.category||'other',severity:issue.severity||'minor',observation:issue.observation||'',status:'UNMAPPED',reason:'Missing or invalid timeSeconds.'};
  const shotIndex=shots.findIndex((s,i)=>t>=Number(s.start)-1e-4&&t<Number(s.start)+Number(s.dur)-1e-4);
  if(shotIndex<0)return {issueIndex:index,timeSeconds:t,status:'UNMAPPED',reason:'Timestamp is outside episode timing.'};
  const s=shots[shotIndex], episodeShot=episode.shots[shotIndex];
  const startFrame=Math.round(Number(s.start)*Number(timing.fps));
  const endFrame=Math.round((Number(s.start)+Number(s.dur))*Number(timing.fps));
  return {issueIndex:index,timeSeconds:t,category:issue.category||'other',severity:issue.severity||'minor',observation:issue.observation||'',recommendedFix:issue.recommendedFix||'',shotIndex,shotNumber:shotIndex+1,shotId:episodeShot?.id||null,environment:episodeShot?.set||null,startSeconds:+Number(s.start).toFixed(6),endSeconds:+(Number(s.start)+Number(s.dur)).toFixed(6),startFrame,endFrame,frameCount:endFrame-startFrame,action:'REVIEW_SOURCE_THEN_TARGETED_RERENDER',command:`npm run ai:rerender-shot -- ${slug} ${shotIndex+1} --dry-run`,humanApprovalRequired:true};
});
const plan={schemaVersion:1,createdAt:new Date().toISOString(),slug,fps:Number(timing.fps),sourceReview:path.resolve(reviewArg),overall:review.overall||'UNSPECIFIED',automaticRepair:false,automaticApproval:false,jobs,unmappedCount:jobs.filter(x=>x.status==='UNMAPPED').length,blockedReason:'Visual findings must first be corrected in the episode source/shot plan. The tool only prepares a targeted re-render; it never guesses content edits.'};
const out=path.resolve(outArg||path.join(ROOT,'out','ai-review',slug,'targeted-repair-plan.json'));
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(plan,null,2)+'\n');
console.log(JSON.stringify({output:path.relative(ROOT,out),jobs:jobs.length,mapped:jobs.filter(x=>x.shotIndex!==undefined).length,unmapped:plan.unmappedCount,commands:jobs.filter(x=>x.shotIndex!==undefined).map(x=>x.command)},null,2));
