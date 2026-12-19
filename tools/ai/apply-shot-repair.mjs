#!/usr/bin/env node
// Replaces an exact frame-aligned shot range in a master MP4 using a rerendered clip.
// Original master audio is preserved; output is always a new file.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const [sourceArg,clipArg,startArg,endArg,outputArg]=process.argv.slice(2);
if(!sourceArg||!clipArg||startArg===undefined||endArg===undefined||!outputArg){console.error('Usage: npm run ai:apply-shot-repair -- <master.mp4> <rerendered-shot.mp4> <start-sec> <end-sec> <new-master.mp4>');process.exit(2)}
const source=path.resolve(sourceArg),clip=path.resolve(clipArg),output=path.resolve(outputArg);
for(const p of [source,clip])if(!fs.existsSync(p))throw new Error(`Input not found: ${p}`);
if(output===source||output===clip)throw new Error('Output must be a new path; source and repair clip are never overwritten.');
if(fs.existsSync(output))throw new Error(`Output already exists; choose a new path: ${output}`);
const run=(bin,args)=>{const r=spawnSync(bin,args,{encoding:'utf8',maxBuffer:32*1024*1024});if(r.error)throw r.error;if(r.status!==0)throw new Error(`${bin} failed: ${(r.stderr||'').slice(-5000)}`);return r.stdout||''};
const probe=p=>JSON.parse(run('ffprobe',['-v','error','-count_frames','-show_streams','-show_format','-of','json',p]));
const a=probe(source),b=probe(clip),av=a.streams.find(x=>x.codec_type==='video'),bv=b.streams.find(x=>x.codec_type==='video');
if(!av||!bv)throw new Error('Both inputs must contain a video stream.');
const fpsText=av.avg_frame_rate||av.r_frame_rate, [fn,fd]=fpsText.split('/').map(Number),fps=fn/fd;
if(!Number.isFinite(fps)||Math.abs(fps-60)>0.001)throw new Error(`Master must be 60 FPS; detected ${fpsText}.`);
if(Number(bv.width)!==Number(av.width)||Number(bv.height)!==Number(av.height))throw new Error(`Repair dimensions ${bv.width}x${bv.height} do not match master ${av.width}x${av.height}.`);
const clipFps=bv.avg_frame_rate||bv.r_frame_rate;if(Math.abs((()=>{const [n,d]=clipFps.split('/').map(Number);return n/d})()-fps)>0.001)throw new Error(`Repair frame rate ${clipFps} does not match master ${fpsText}.`);
const start=Number(startArg),end=Number(endArg),duration=Number(a.format.duration),sourceFrames=Number(av.nb_read_frames||av.nb_frames),clipFrames=Number(bv.nb_read_frames||bv.nb_frames);
if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end>duration+0.001)throw new Error('Invalid repair time range.');
const startFrame=Math.round(start*fps),endFrame=Math.round(end*fps),expected=endFrame-startFrame;
if(Math.abs(start-startFrame/fps)>0.0005||Math.abs(end-endFrame/fps)>0.0005)throw new Error('Repair range must align exactly to 60 FPS frame boundaries.');
if(endFrame>sourceFrames)throw new Error('Repair end exceeds source frame count.');
if(clipFrames!==expected)throw new Error(`Repair clip has ${clipFrames} frames; expected exactly ${expected} for [${startFrame}, ${endFrame}).`);
if(!sourceFrames)throw new Error('Could not determine source frame count.');
fs.mkdirSync(path.dirname(output),{recursive:true});const temp=fs.mkdtempSync(path.join(os.tmpdir(),'oddchaser-shot-repair-'));
const parts=[];const enc=['-an','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-r',String(fps),'-fps_mode','cfr'];
const makePart=(input,filter,name)=>{const p=path.join(temp,name+'.mp4');run('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',input,'-vf',filter,...enc,p]);parts.push(p)};
try{
  if(startFrame>0)makePart(source,`trim=start_frame=0:end_frame=${startFrame},setpts=PTS-STARTPTS`,'before');
  makePart(clip,`trim=start_frame=0:end_frame=${expected},setpts=PTS-STARTPTS`,'replacement');
  if(endFrame<sourceFrames)makePart(source,`trim=start_frame=${endFrame},setpts=PTS-STARTPTS`,'after');
  const list=path.join(temp,'concat.txt');fs.writeFileSync(list,parts.map(p=>`file '${p.replace(/'/g,"'\\''")}'`).join('\n')+'\n');
  const videoOnly=path.join(temp,'joined-video.mp4');run('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',list,'-c','copy','-video_track_timescale','60000',videoOnly]);
  const candidate=path.join(temp,'candidate.mp4');
  // Do not use -shortest here: an AAC stream can end a few milliseconds before the final
  // video frame, causing FFmpeg to silently discard 1–2 source frames. Bound the mux by the
  // master's measured duration instead, preserving the exact video frame count and source audio.
  run('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',videoOnly,'-i',source,'-map','0:v:0','-map','1:a?','-map_metadata','1','-c:v','copy','-c:a','copy','-movflags','+faststart','-t',duration.toFixed(6),candidate]);
  const c=probe(candidate),cv=c.streams.find(x=>x.codec_type==='video');
  const outFrames=Number(cv.nb_read_frames||cv.nb_frames),outDur=Number(c.format.duration);
  if(outFrames!==sourceFrames)throw new Error(`Final frame count ${outFrames} differs from source ${sourceFrames}.`);
  if(Math.abs(outDur-duration)>1/fps)throw new Error(`Final duration ${outDur}s differs from source ${duration}s.`);
  fs.copyFileSync(candidate,`${output}.tmp`);fs.renameSync(`${output}.tmp`,output);
  console.log(JSON.stringify({status:'SHOT_REPLACED',output,sourceFrames,outFrames,sourceDuration:duration,outputDuration:outDur,range:{startFrame,endFrame,frameCount:expected},audioPreservedFromSource:true,sourceOverwritten:false},null,2));
}finally{fs.rmSync(temp,{recursive:true,force:true})}
