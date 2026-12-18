#!/usr/bin/env node
// Fail-closed technical gate. Never auto-approves artistic quality or publication.
import fs from 'node:fs';
import path from 'node:path';
const p=process.argv[2];
if(!p){console.error('Usage: node tools/ai/production-gate.mjs <technical-review.json>');process.exit(2)}
const report=JSON.parse(fs.readFileSync(path.resolve(p),'utf8'));
const schemaErrors=[];
if(!report||typeof report!=='object')schemaErrors.push('Review report must be a JSON object.');
if(!report.media||typeof report.media!=='object')schemaErrors.push('Review report is missing media metadata.');
if(!Array.isArray(report.findings))schemaErrors.push('Review report is missing findings array.');
const findings=Array.isArray(report.findings)?report.findings:[];
const errors=findings.filter(x=>x.severity==='error');
const criticalCodes=new Set(['BLACK_INTERVAL','NO_AUDIO_STREAM','INVALID_DURATION','DECODE_ERRORS','LOW_RESOLUTION','NON_60_FPS','FRAME_DURATION_MISMATCH']);
const criticalWarnings=findings.filter(x=>x.severity==='warning'&&criticalCodes.has(x.code));
const warnings=findings.filter(x=>x.severity==='warning'&&!criticalCodes.has(x.code));
const blocked=schemaErrors.length>0||errors.length>0||criticalWarnings.length>0;
const result={status:blocked?'BLOCKED':'REQUIRES_HUMAN_REVIEW',schemaErrors,errors,criticalWarnings,otherWarnings:warnings,automaticallyApproved:false,note:'Passing technical checks is not certification of artistic quality, story continuity, lip-sync, or zero defects. Full-video playback and human review are mandatory.'};
console.log(JSON.stringify(result,null,2));
if(blocked)process.exit(1);
