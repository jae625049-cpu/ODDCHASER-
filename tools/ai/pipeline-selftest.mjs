import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const scripts=['inspect-video.mjs','claude-review.mjs','apply-edit-plan.mjs','production-gate.mjs','plan-targeted-repair.mjs','rerender-shot.mjs','apply-shot-repair.mjs'];
for(const f of scripts){const r=spawnSync(process.execPath,['--check',path.join(root,'tools/ai',f)],{encoding:'utf8'});if(r.status!==0)throw new Error(`${f}: ${r.stderr}`)}
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'oddchaser-ai-qc-'));
const run=(cmd,args)=>{const r=spawnSync(cmd,args,{encoding:'utf8',maxBuffer:32*1024*1024});if(r.error)throw r.error;if(r.status!==0)throw new Error(`${cmd} ${args.join(' ')} failed: ${r.stderr}`);return r.stdout||''};
try{
  const report={schemaVersion:2,media:{},findings:[]},rp=path.join(tmp,'review.json');fs.writeFileSync(rp,JSON.stringify(report));
  const gate=spawnSync(process.execPath,[path.join(root,'tools/ai/production-gate.mjs'),rp],{encoding:'utf8'});
  if(gate.status!==0||!gate.stdout.includes('REQUIRES_HUMAN_REVIEW'))throw new Error('Production gate did not require human review.');
  const bad=path.join(tmp,'bad.json');fs.writeFileSync(bad,JSON.stringify({media:{},findings:[{severity:'error',code:'NO_AUDIO_STREAM'}]}));
  const blocked=spawnSync(process.execPath,[path.join(root,'tools/ai/production-gate.mjs'),bad],{encoding:'utf8'});
  if(blocked.status===0||!blocked.stdout.includes('BLOCKED'))throw new Error('Production gate failed to block a critical error.');
  const low=path.join(tmp,'low.json');fs.writeFileSync(low,JSON.stringify({media:{},findings:[{severity:'warning',code:'LOW_RESOLUTION'}]}));
  const lowGate=spawnSync(process.execPath,[path.join(root,'tools/ai/production-gate.mjs'),low],{encoding:'utf8'});
  if(lowGate.status===0||!lowGate.stdout.includes('BLOCKED'))throw new Error('Production gate failed to block a non-master resolution.');

  // Exercise the complete frame-aligned replacement path on a generated 3-second synthetic MP4.
  const source=path.join(tmp,'source.mp4'),clip=path.join(tmp,'replacement.mp4'),output=path.join(tmp,'repaired.mp4');
  run('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','testsrc2=size=640x360:rate=60:duration=3','-f','lavfi','-i','sine=frequency=440:sample_rate=48000:duration=3','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',source]);
  run('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','testsrc2=size=640x360:rate=60:duration=1','-c:v','libx264','-pix_fmt','yuv420p','-an',clip]);
  run(process.execPath,[path.join(root,'tools/ai/apply-shot-repair.mjs'),source,clip,'1','2',output]);
  const p=JSON.parse(run('ffprobe',['-v','error','-count_frames','-show_streams','-show_format','-of','json',output]));
  const v=p.streams.find(s=>s.codec_type==='video'),a=p.streams.find(s=>s.codec_type==='audio');
  if(Number(v.nb_read_frames)!==180||!a)throw new Error('Shot repair output lost frames or source audio.');

  // Verify that silent audio is parsed and surfaced as a review finding.
  const silenceVideo=path.join(tmp,'silence.mp4');
  run('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','testsrc2=size=640x360:rate=60:duration=3','-f','lavfi','-i','anullsrc=channel_layout=stereo:sample_rate=48000:duration=3','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',silenceVideo]);
  const inspect=run(process.execPath,[path.join(root,'tools/ai/inspect-video.mjs'),silenceVideo,'ai-pipeline-silence-selftest','--interval','1']);
  const inspection=JSON.parse(fs.readFileSync(path.join(root,'out','ai-review','ai-pipeline-silence-selftest','technical-review.json'),'utf8'));
  if(!inspection.findings.some(x=>x.code==='LONG_AUDIO_SILENCE'))throw new Error('Inspector failed to report a 3-second silent audio track.');
  fs.rmSync(path.join(root,'out','ai-review','ai-pipeline-silence-selftest'),{recursive:true,force:true});
  console.log('PASS AI pipeline syntax checks');
  console.log('PASS human-review, critical-error and master-spec production gates');
  console.log('PASS frame-aligned shot replacement with unchanged master frame count and preserved audio');
  console.log('PASS long audio-silence detection');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
