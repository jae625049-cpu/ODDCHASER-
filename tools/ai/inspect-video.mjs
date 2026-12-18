#!/usr/bin/env node
// Offline-first master inspection. Decodes the complete video stream, samples frames,
// checks black/silence intervals and writes a machine-readable evidence report.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const inputArg = argv.find(x => !x.startsWith('--'));
const value = flag => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : undefined; };
const slugArg = value('--slug') || argv.filter(x => !x.startsWith('--'))[1];
const intervalArg = Number(value('--interval') || 20);
if (!inputArg) {
  console.error('Usage: npm run ai:inspect -- <video.mp4> [slug] [--interval 20]');
  process.exit(2);
}
if (!Number.isFinite(intervalArg) || intervalArg < 1 || intervalArg > 600) throw new Error('--interval must be between 1 and 600 seconds.');
const video = path.resolve(inputArg);
if (!fs.existsSync(video)) throw new Error(`Video not found: ${video}`);
const run = (bin, args, opts = {}) => {
  const r = spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${bin} failed (${r.status}): ${(r.stderr || '').slice(-4000)}`);
  return { stdout: r.stdout || '', stderr: r.stderr || '' };
};
const probe = JSON.parse(run('ffprobe', ['-v','error','-count_frames','-show_streams','-show_format','-of','json',video]).stdout);
const vs = probe.streams.find(s => s.codec_type === 'video');
const aud = probe.streams.filter(s => s.codec_type === 'audio');
if (!vs) throw new Error('No video stream found.');
const duration = Number(probe.format.duration || 0);
const width = Number(vs.width || 0), height = Number(vs.height || 0);
const fps = String(vs.avg_frame_rate || vs.r_frame_rate || 'unknown');
const frameCount = Number(vs.nb_read_frames || vs.nb_frames || 0);
const slug = slugArg || path.basename(video, path.extname(video));
if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(slug)) throw new Error('Slug contains unsupported characters.');
const outDir = path.join(ROOT,'out','ai-review',slug);
const framesDir = path.join(outDir,'frames');
fs.mkdirSync(framesDir,{recursive:true});

// Evenly distributed frames, at least 8 and at most 36, plus a midpoint sample.
const sampleCount = Math.min(36, Math.max(8, Math.ceil(duration / intervalArg)));
const frames = [];
for (let i=0;i<sampleCount;i++) {
  const t = duration * (i + 0.5) / sampleCount;
  const dest = path.join(framesDir,`frame_${String(i+1).padStart(3,'0')}.jpg`);
  run('ffmpeg',['-hide_banner','-loglevel','error','-y','-ss',String(t),'-i',video,'-frames:v','1','-vf','scale=960:-2:flags=lanczos','-q:v','3',dest]);
  frames.push({timeSeconds:+t.toFixed(3),file:path.relative(ROOT,dest).replace(/\\/g,'/')});
}

// Complete decode scan catches damaged packets/frames that sparse sampling misses.
const decode = spawnSync('ffmpeg',['-hide_banner','-v','error','-i',video,'-map','0:v:0','-f','null','-'],{encoding:'utf8',maxBuffer:32*1024*1024});
const decodeErrors = `${decode.stderr || ''}${decode.stdout || ''}`.split(/\r?\n/).filter(Boolean).slice(0,100);

const blackRun = run('ffmpeg',['-hide_banner','-i',video,'-vf','blackdetect=d=0.15:pix_th=0.10','-an','-f','null','-']);
const silenceRun = aud.length ? run('ffmpeg',['-hide_banner','-i',video,'-af','silencedetect=n=-45dB:d=0.5','-vn','-f','null','-']) : {stdout:'',stderr:''};
const blackLog = `${blackRun.stdout}\n${blackRun.stderr}`;
const silenceLog = `${silenceRun.stdout}\n${silenceRun.stderr}`;
const black = [...blackLog.matchAll(/black_start:\s*([\d.]+)\s+black_end:\s*([\d.]+)\s+black_duration:\s*([\d.]+)/g)].map(m=>({start:+m[1],end:+m[2],duration:+m[3]}));
const silence = [...silenceLog.matchAll(/silence_start:\s*([\d.]+)[\s\S]*?silence_duration:\s*([\d.]+)/g)].map(m=>({start:+m[1],duration:+m[2]}));
const findings=[];
if (!(duration>0)) findings.push({severity:'error',code:'INVALID_DURATION',message:'Video duration is invalid.'});
if (!aud.length) findings.push({severity:'error',code:'NO_AUDIO_STREAM',message:'No audio stream detected.'});
if (width<1920||height<1080) findings.push({severity:'warning',code:'LOW_RESOLUTION',message:`Detected ${width}x${height}; ODDCHASER master target is 1920x1080.`});
if (fps!=='60/1' && fps!=='60/1.0') findings.push({severity:'warning',code:'NON_60_FPS',message:`Detected frame rate ${fps}; project target is 60 FPS.`});
if (frameCount && duration && Math.abs(frameCount / (fps.includes('/') ? Number(fps.split('/')[0])/Number(fps.split('/')[1]) : Number(fps)) - duration) > 0.08) findings.push({severity:'warning',code:'FRAME_DURATION_MISMATCH',message:`Frame count (${frameCount}) and container duration (${duration.toFixed(3)}s) differ by more than 80 ms.`});
if (decode.status!==0 || decodeErrors.length) findings.push({severity:'error',code:'DECODE_ERRORS',message:`Full-video decode reported ${decodeErrors.length || 1} error line(s).`});
for (const b of black) if (b.duration>=0.5) findings.push({severity:'warning',code:'BLACK_INTERVAL',message:`Black interval ${b.start}s–${b.end}s (${b.duration}s). Confirm intentional fade/transition.`});
for (const s of silence) if (s.duration>=2) findings.push({severity:'warning',code:'LONG_AUDIO_SILENCE',message:`Audio silence at ${s.start}s for ${s.duration}s. Confirm intentional.`});

const report={schemaVersion:2,createdAt:new Date().toISOString(),source:video,media:{durationSeconds:duration,width,height,frameRate:fps,frameCount,videoCodec:vs.codec_name,pixelFormat:vs.pix_fmt,audioStreams:aud.length,audioCodecs:aud.map(x=>x.codec_name),audioSampleRates:aud.map(x=>x.sample_rate),audioChannels:aud.map(x=>x.channels)},coverage:{fullVideoDecode:decode.status===0,decodeErrorLines:decodeErrors.length,sampledFrames:frames.length,sampleIntervalTargetSeconds:intervalArg},sampleFrames:frames,technicalChecks:{blackIntervals:black,silenceIntervals:silence},findings,limitations:['Full decode confirms decodability, not visual correctness.','Sampled frames do not prove every frame is visually correct.','Lip-sync, story continuity, object intersections and artistic quality require semantic/audio review.','Claude review is optional and only sees sampled frames; it does not inspect the complete audio track.','No changes were made to the source video.']};
fs.writeFileSync(path.join(outDir,'technical-review.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(outDir,'technical-review.md'),`# ODDCHASER Technical Video Review\n\n- Source: ${video}\n- Duration: ${duration.toFixed(3)} s\n- Video: ${width}x${height} @ ${fps} (${vs.codec_name}, ${vs.pix_fmt||'unknown'})\n- Decoded frames: ${frameCount||'unknown'}\n- Audio streams: ${aud.length}\n- Full decode: ${decode.status===0?'PASS':'FAIL'}\n\n## Findings\n${findings.length?findings.map(x=>`- **${x.severity.toUpperCase()} ${x.code}** — ${x.message}`).join('\n'):'- No technical heuristic findings.'}\n\n## Sample frames\n${frames.map(f=>`- ${f.timeSeconds}s: ${f.file}`).join('\n')}\n\n## Limitations\n${report.limitations.map(x=>`- ${x}`).join('\n')}\n`);
console.log(JSON.stringify({report:path.relative(ROOT,path.join(outDir,'technical-review.json')),frames:frames.length,frameCount,fullDecode:decode.status===0,findings},null,2));
if (findings.some(x=>x.severity==='error')) process.exitCode=1;
