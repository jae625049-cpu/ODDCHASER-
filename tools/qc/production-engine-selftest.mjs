#!/usr/bin/env node
/** Smoke-tests the no-paid-API SRT -> deterministic shot plan -> audio-timed episode path. */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const slug='qc-auto-director-smoke';
const folder=path.join(ROOT,'public','episodes',slug);
const srt='tests/fixtures/engine-validation/engine-test.srt', mp3='tests/fixtures/engine-validation/assets/engine-test.mp3';
const hash=()=>createHash('sha256').update(fs.readFileSync(path.join(ROOT,mp3))).digest('hex');
const before=hash();
function run(file,args){const r=spawnSync(process.execPath,[file,...args],{cwd:ROOT,encoding:'utf8'});if(r.status!==0)throw new Error(`${file} failed (${r.status})\n${r.stdout}\n${r.stderr}`);return r.stdout;}
try{
  fs.rmSync(folder,{recursive:true,force:true});
  const out=run('tools/production/auto-director.mjs',[slug,srt,'--title','Automated Director Smoke Test']);
  const report=JSON.parse(fs.readFileSync(path.join(folder,'auto-director-report.json'),'utf8'));
  const firstPlan=fs.readFileSync(path.join(folder,'episode.json'),'utf8');
  run('tools/production/auto-director.mjs',[slug,srt,'--title','Automated Director Smoke Test','--force']);
  const secondPlan=fs.readFileSync(path.join(folder,'episode.json'),'utf8');
  if(firstPlan!==secondPlan)throw new Error('Auto-director output is not byte-for-byte deterministic for identical inputs.');
  if(report.status!=='AUTO_DIRECTOR_PLAN_CREATED'||!report.plannedShots)throw new Error('Auto-director did not produce a non-empty shot plan.');
  run('tools/cloud/timing-from-srt.mjs',[slug,srt,mp3]);
  const validation=JSON.parse(run('tools/cloud/validate-episode.mjs',[slug,mp3,srt]));
  const pipeline=JSON.parse(run('tools/cloud/pipeline-selftest.mjs',[slug,'12',mp3,srt]));
  if(pipeline.status!=='PASS'||pipeline.shots!==report.plannedShots)throw new Error('Generic cloud-pipeline invariants failed for the generated plan.');
  run('tools/qc/asset-integrity.mjs',[slug,mp3,srt]);
  const integrity=JSON.parse(fs.readFileSync(path.join(ROOT,'out',slug,'asset-integrity.json'),'utf8'));
  if(integrity.status!=='PASS'||integrity.failureCount!==0)throw new Error(`Asset-integrity gate did not pass for generated plan: ${integrity.failureCount??'unknown'} failure(s).`);
  if(validation.status!=='PASS'||validation.shots!==report.plannedShots)throw new Error('Generated episode did not pass timing/audio/SRT validation.');
  const masterQc=run('tools/qc/master-qc.cjs',[path.join('public','episodes',slug,'episode.json')]);
  const masterReport=JSON.parse(fs.readFileSync(path.join(folder,'master-qc.json'),'utf8'));
  if(masterReport.summary.errors!==0)throw new Error(`Auto-generated episode failed Master QC with ${masterReport.summary.errors} errors.\n${masterQc}`);
  const editorial=run('tools/qc/cinematic-analysis.cjs',[path.join('public','episodes',slug,'episode.json')]);
  const editorialReport=JSON.parse(fs.readFileSync(path.join(folder,'cinematic-analysis.json'),'utf8'));
  if(editorialReport.summary.errors!==0)throw new Error(`Auto-generated episode has ${editorialReport.summary.errors} cinematic continuity errors.\n${editorial}`);
  if(hash()!==before)throw new Error('Master MP3 changed during production smoke test.');
  console.log(JSON.stringify({status:'PASS',director:report.status,shots:report.plannedShots,transcriptCoverage:validation.transcriptCoverage,pipelineFrames:pipeline.totalFrames,assetIntegrityChecks:integrity.checks?.length||0,masterQcErrors:masterReport.summary.errors,editorialErrors:editorialReport.summary.errors,editorialNotes:editorialReport.summary.warnings,masterMp3Preserved:true},null,2));
}finally{fs.rmSync(folder,{recursive:true,force:true});fs.rmSync(path.join(ROOT,'out',slug),{recursive:true,force:true});}
