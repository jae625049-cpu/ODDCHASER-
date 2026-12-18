#!/usr/bin/env node
// Applies only an explicitly approved, conservative cut-only EDL. Source is never overwritten.
import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
const [videoArg,planArg]=process.argv.slice(2);if(!videoArg||!planArg){console.error('Usage: node tools/ai/apply-edit-plan.mjs <source.mp4> <approved-edit-plan.json>');process.exit(2)}
const video=path.resolve(videoArg),plan=JSON.parse(fs.readFileSync(path.resolve(planArg),'utf8'));
if(plan.approved!==true)throw new Error('Edit plan must contain approved: true. Human approval is required.');
if(!Array.isArray(plan.segments)||!plan.segments.length)throw new Error('Plan requires non-empty segments.');
const probe=spawnSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',video],{encoding:'utf8'});if(probe.status!==0)throw new Error(probe.stderr);const duration=Number(probe.stdout.trim());
let last=0;for(const [i,s] of plan.segments.entries()){if(!Number.isFinite(s.start)||!Number.isFinite(s.end)||s.start<0||s.end<=s.start||s.end>duration+0.02)throw new Error(`Invalid segment ${i}`);if(s.start<last-0.001)throw new Error('Segments must be chronological and non-overlapping.');last=s.end;}
const out=path.resolve(plan.output||path.join(path.dirname(video),path.basename(video,path.extname(video))+'-edited.mp4'));if(out===video)throw new Error('Output must not overwrite source.');
const temp=path.join(path.dirname(out),`.oddchaser-edit-${process.pid}`);fs.mkdirSync(temp,{recursive:true});const parts=[];
try{for(let i=0;i<plan.segments.length;i++){const s=plan.segments[i],p=path.join(temp,`part-${String(i).padStart(3,'0')}.mp4`);const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-ss',String(s.start),'-to',String(s.end),'-i',video,'-map','0:v:0','-map','0:a?','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-ar','48000','-ac','2',p],{stdio:'inherit'});if(r.status!==0)throw new Error(`FFmpeg failed on segment ${i}`);parts.push(p)}
const list=path.join(temp,'concat.txt');fs.writeFileSync(list,parts.map(p=>`file '${p.replace(/'/g,"'\\''")}'`).join('\n'));const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',list,'-c','copy',out],{stdio:'inherit'});if(r.status!==0)throw new Error('FFmpeg concat failed');console.log(`Created ${out}`);
}finally{fs.rmSync(temp,{recursive:true,force:true})}
