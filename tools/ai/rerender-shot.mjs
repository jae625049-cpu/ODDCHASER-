#!/usr/bin/env node
// Re-renders one authored shot only. It creates a preview clip and never replaces the master video.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const args=process.argv.slice(2),slug=args[0],shotNumber=Number(args[1]),dry=args.includes('--dry-run');
if(!slug||!Number.isInteger(shotNumber)||shotNumber<1){console.error('Usage: npm run ai:rerender-shot -- <episode-slug> <shot-number> [--dry-run]');process.exit(2)}
if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw new Error('Invalid episode slug.');
const timing=JSON.parse(fs.readFileSync(path.join(ROOT,'public','episodes',slug,'timing.json'),'utf8'));
const s=timing.shots?.[shotNumber-1];if(!s)throw new Error(`Shot ${shotNumber} does not exist.`);
const fps=Number(timing.fps);if(fps!==60)throw new Error(`Targeted re-render requires 60 FPS; timing has ${timing.fps}.`);
const startFrame=Math.round(Number(s.start)*fps),endFrame=Math.round((Number(s.start)+Number(s.dur))*fps);
if(endFrame<=startFrame)throw new Error('Shot resolves to an empty frame range.');
const from=(startFrame/fps).toFixed(6),to=(endFrame/fps).toFixed(6);
const command=[path.join(ROOT,'tools','build-episode.mjs'),slug,'--from',from,'--to',to,'--no-audio'];
const output=path.join(ROOT,'out',slug,`preview_${from}-${to}.mp4`);
console.log(JSON.stringify({slug,shotNumber,shotId:JSON.parse(fs.readFileSync(path.join(ROOT,'public','episodes',slug,'episode.json'),'utf8')).shots[shotNumber-1]?.id||null,startFrame,endFrame,frameCount:endFrame-startFrame,startSeconds:from,endSeconds:to,output,command:['node',...command.map(x=>path.relative(ROOT,x).startsWith('..')?x:path.relative(ROOT,x))]},null,2));
if(dry)process.exit(0);
const r=spawnSync(process.execPath,command,{cwd:ROOT,stdio:'inherit'});if(r.error)throw r.error;if(r.status!==0)process.exit(r.status??1);
if(!fs.existsSync(output))throw new Error(`Expected render output was not created: ${output}`);
console.log(`TARGETED SHOT PREVIEW CREATED: ${output}`);
console.log('Review it, correct the source shot first if needed, then use ai:apply-shot-repair with a matching master video.');
