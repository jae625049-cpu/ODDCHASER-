#!/usr/bin/env node
/**
 * ODDCHASER Master QC
 * Static episode-spec checks plus optional final MP4 technical/content checks.
 * Usage: node tools/qc/master-qc.cjs <episode.json> [final.mp4] [report.json]
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const [episodePath, videoPath, ...restArgs] = process.argv.slice(2);
const humanReviewed = restArgs.includes('--human-reviewed');
const reportPath = restArgs.find(arg => !arg.startsWith('--'));
if (!episodePath) {
  console.error('Usage: node tools/qc/master-qc.cjs <episode.json> [final.mp4] [report.json]');
  process.exit(2);
}
const findings = [];
const add = (severity, category, message, shotId = null, evidence = null) =>
  findings.push({ severity, category, message, shotId, evidence });

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  if (r.error) throw r.error;
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}
function finite(n) { return typeof n === 'number' && Number.isFinite(n); }

let episode;
try { episode = JSON.parse(fs.readFileSync(episodePath, 'utf8')); }
catch (e) { console.error(`Cannot read episode JSON: ${e.message}`); process.exit(2); }

const shots = Array.isArray(episode.shots) ? episode.shots : [];
if (!shots.length) add('error', 'structure', 'Episode has no shots.');
if (episode.fps !== 60) add('error', 'specification', `Expected fps=60, got ${episode.fps}.`);
if (!episode.slug) add('error', 'structure', 'Missing episode slug.');

const ids = new Set();
for (const [index, shot] of shots.entries()) {
  const id = shot.id || `shot-${index + 1}`;
  if (!shot.id) add('error', 'structure', 'Shot is missing a stable id.', id);
  if (ids.has(id)) add('error', 'structure', 'Duplicate shot id.', id);
  ids.add(id);
  if (!['3d', 'card'].includes(shot.kind)) add('error', 'structure', `Unsupported shot kind "${shot.kind}".`, id);
  if (shot.kind === '3d') {
    if (!shot.set) add('error', 'scene', '3D shot has no set.', id);
    if (!Array.isArray(shot.actors) || !shot.actors.length) add('warn', 'character', 'No visible actors declared.', id);
    if (shot.camera && finite(shot.camera.fov) && (shot.camera.fov < 20 || shot.camera.fov > 100))
      add('warn', 'camera', `Unusual camera FOV ${shot.camera.fov}.`, id);
    if (shot.camera && finite(shot.camera.height) && Math.abs(shot.camera.height) > 25)
      add('warn', 'camera', `Extreme camera height offset ${shot.camera.height}.`, id);
  }
  const overlays = Array.isArray(shot.overlays) ? shot.overlays : [];
  for (const [oi, o] of overlays.entries()) {
    const label = `${o.type || 'unknown'} overlay #${oi + 1}`;
    const strings = ['text','big','small','label','headline','ticker','tag','value','from','to']
      .map(k => [k, o[k]]).filter(([,v]) => typeof v === 'string' && v.length);
    for (const [key, value] of strings) {
      if (value.length > 72 && ['big','headline','label','ticker','text'].includes(key))
        add('warn', 'typography', `${label}: ${key} is ${value.length} chars; verify wrapping/fit.`, id, { key, length: value.length, value });
      if (/[�\u0000-\u0008]/.test(value))
        add('error', 'typography', `${label}: ${key} contains replacement/control characters.`, id, { value });
    }
    if (o.type === 'stat' && typeof o.value === 'string' && o.value.length > 18)
      add(o.value.length > 22 ? 'error' : 'warn', 'typography', `${label}: unusually long stat value; over 22 characters exceeds the supported single-line financial callout width.`, id, { value: o.value, length:o.value.length });
    if (o.type === 'stopwatch' && [o.from,o.to].some(v => typeof v === 'string' && v.length > 16))
      add([o.from,o.to].some(v => typeof v === 'string' && v.length > 24) ? 'error' : 'warn', 'typography', `${label}: stopwatch value may exceed its 400 px value strip.`, id, { from:o.from, to:o.to });
    if (o.type === 'news' && typeof o.headline === 'string' && o.headline.length > 38)
      add('warn', 'typography', `${label}: headline may exceed lower-third width.`, id, { value: o.headline });
    if (o.at !== undefined && !finite(o.at) && typeof o.at !== 'string')
      add('error', 'timing', `${label}: invalid start time.`, id);
    if (o.until !== undefined && finite(o.at) && finite(o.until) && o.until <= o.at)
      add('error', 'timing', `${label}: end time must be after start time.`, id);
  }
  // Same-shot overlay timing collisions are flagged for a human/browser geometry check.
  for (let a = 0; a < overlays.length; a++) for (let b = a + 1; b < overlays.length; b++) {
    const x = overlays[a], y = overlays[b];
    if (!finite(x.at ?? 0) || !finite(y.at ?? 0)) continue; // word cues are resolved by browser audit
    const xs = x.at ?? 0, xe = finite(x.until) ? x.until : Infinity;
    const ys = y.at ?? 0, ye = finite(y.until) ? y.until : Infinity;
    if (Math.max(xs, ys) < Math.min(xe, ye)) {
      const zone = o => o.type === 'stat' ? (o.pos === 'left' || o.pos === 'bottom-left' ? 'left' : o.pos === 'center' ? 'center' : o.pos === 'bottom-right' ? 'bottom-right' : 'right')
        : o.type === 'label' ? (o.corner || 'tl').slice(0,1) === 't' ? 'top' : 'bottom'
        : o.type === 'stopwatch' ? 'top-right'
        : o.type === 'news' ? 'lower-third'
        : o.type === 'title' ? 'top-center'
        : o.type === 'caption' ? 'bottom-center' : 'unknown';
      const cornerTypes = new Set(['stat','stopwatch','label','news','title','caption']);
      if (cornerTypes.has(x.type) && cornerTypes.has(y.type) && zone(x) === zone(y))
        add('warn', 'typography-layout', `Concurrent ${x.type} and ${y.type} overlays occupy the same ${zone(x)} zone; verify browser geometry.`, id, { first: x.type, second: y.type, zone: zone(x), overlapFrom: Math.max(xs,ys) });
    }
  }
}
if (shots.length && ids.size !== shots.length) add('error', 'structure', 'Shot ID uniqueness check failed.');

let media = null;
if (videoPath) {
  if (!fs.existsSync(videoPath)) add('error', 'media', `Final video not found: ${videoPath}`);
  else {
    try {
      const p = run('ffprobe', ['-v','error','-count_frames','-show_streams','-show_format','-of','json',videoPath]);
      if (p.status !== 0) throw new Error(p.stderr);
      const probe = JSON.parse(p.stdout);
      const v = (probe.streams || []).find(s => s.codec_type === 'video');
      const a = (probe.streams || []).find(s => s.codec_type === 'audio');
      if (!v) add('error','media','No video stream found.');
      else {
        const rate = value => {
          if (!value) return NaN;
          if (!String(value).includes('/')) return Number(value);
          const [n,d] = String(value).split('/').map(Number);
          return d ? n / d : NaN;
        };
        const fpsValue = rate(v.avg_frame_rate);
        const nominalFps = rate(v.r_frame_rate);
        const frameCount = Number(v.nb_read_frames || v.nb_frames || 0);
        const formatDuration = Number(probe.format?.duration || 0);
        media = { width: v.width, height: v.height, fps: fpsValue, nominalFps, frames: frameCount, videoCodec: v.codec_name, pixelFormat: v.pix_fmt, duration: formatDuration, audioCodec: a?.codec_name || null, sampleRate: Number(a?.sample_rate || 0), channels: a?.channels || 0, audioDuration: Number(a?.duration || 0) };
        if (v.width !== 1920 || v.height !== 1080) add('error','media',`Expected 1920x1080, got ${v.width}x${v.height}.`);
        if (Math.abs(fpsValue - 60) > 0.000001 || Math.abs(nominalFps - 60) > 0.000001) add('error','media',`Expected constant 60 FPS, got avg=${fpsValue}, nominal=${nominalFps}.`);
        if (v.codec_name !== 'h264') add('error','media',`Expected H.264, got ${v.codec_name}.`);
        if (v.pix_fmt !== 'yuv420p') add('error','media',`Expected yuv420p pixel format, got ${v.pix_fmt}.`);
        const timingPath = path.join(path.dirname(episodePath), 'timing.json');
        if (fs.existsSync(timingPath)) {
          const timing = JSON.parse(fs.readFileSync(timingPath,'utf8'));
          const expectedFrames = Math.ceil(Number(timing.total) * 60);
          if (frameCount !== expectedFrames) add('error','media',`Decoded frame count is ${frameCount}; expected exactly ${expectedFrames} from timing.json.`);
          if (Math.abs(formatDuration - expectedFrames / 60) > 0.08) add('error','media',`Container duration ${formatDuration.toFixed(4)}s differs from the 60 FPS frame timeline ${(expectedFrames/60).toFixed(4)}s.`);
          if (a?.duration && Math.abs(Number(a.duration) - Number(timing.total)) > 0.15) add('error','audio',`Audio duration ${Number(a.duration).toFixed(3)}s differs from timeline ${Number(timing.total).toFixed(3)}s.`);
        }
        if (!a) add('error','audio','No audio stream found.');
        else {
          if (a.codec_name !== 'aac') add('error','audio',`Expected AAC audio, got ${a.codec_name}.`);
          if (Number(a.sample_rate) !== 48000) add('error','audio',`Expected 48 kHz, got ${a.sample_rate}.`);
          if (a.channels !== 2) add('error','audio',`Expected stereo, got ${a.channels} channels.`);
        }
      }
      // Decode the entire muxed file once while running the video and audio anomaly detectors.
      // This avoids four separate full-file passes on a 6+ minute 1080p60 episode.
      const scan = run('ffmpeg',[
        '-hide_banner','-loglevel','info','-i',videoPath,
        '-vf','blackdetect=d=1.5:pix_th=0.08,freezedetect=n=-50dB:d=3',
        '-af','silencedetect=noise=-55dB:d=2',
        '-f','null','-'
      ]);
      if (scan.status !== 0) add('error','media',`Full MP4 decode failed: ${(scan.stderr || `exit ${scan.status}`).slice(0,2000)}`);
      const blackMatches = [...scan.stderr.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g)].map(m=>({start:+m[1],end:+m[2],duration:+m[3]}));
      if (blackMatches.length) add('warn','visual-black','Potential black intervals detected; review for intentional fades/cuts.',null,blackMatches);
      const freezeMatches = [...scan.stderr.matchAll(/freeze_start:\s*([\d.]+)(?:\s+freeze_duration:\s*([\d.]+))?/g)].map(m=>({start:+m[1],duration:m[2]?+m[2]:null}));
      if (freezeMatches.length) add('warn','visual-freeze','Potential frozen intervals detected; review intentional holds.',null,freezeMatches);
      const silMatches = [...scan.stderr.matchAll(/silence_start:\s*([\d.]+)(?:\s+silence_duration:\s*([\d.]+))?/g)].map(m=>({start:+m[1],duration:m[2]?+m[2]:null}));
      if (silMatches.length) add('warn','audio-silence','Potential audio silence detected; verify against narration/music intent.',null,silMatches);

    } catch (e) { add('error','media',`Media QC failed: ${e.message}`); }
  }
}
const errors = findings.filter(f=>f.severity==='error').length;
const warnings = findings.filter(f=>f.severity==='warn').length;
const requiresHumanReview = Boolean(videoPath) && !humanReviewed || warnings > 0;
const releaseReady = Boolean(videoPath) && humanReviewed && errors === 0 && warnings === 0;
const report = { schemaVersion:1, tool:'ODDCHASER Master QC', generatedAt:new Date().toISOString(), episode:episode.slug, shotCount:shots.length, media, humanReviewApproved:humanReviewed, summary:{ errors,warnings,technicalChecksPassed:errors===0,passed:errors===0,requiresHumanReview,releaseReady }, findings };
const output = reportPath || (videoPath ? `${videoPath}.qc.json` : path.join(path.dirname(episodePath),'master-qc.json'));
fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});
fs.writeFileSync(output,JSON.stringify(report,null,2));
console.log(`ODDCHASER MASTER QC — ${report.summary.passed?'TECHNICAL PASS':'FAIL'} | ${shots.length} shots | ${errors} errors | ${warnings} warnings | human review ${report.summary.requiresHumanReview?'REQUIRED':(humanReviewed?'approved':'not supplied')} | release ${releaseReady?'READY':'NOT APPROVED'}`);
for (const f of findings) console.log(`${f.severity.toUpperCase()} [${f.category}] ${f.shotId ? f.shotId+': ' : ''}${f.message}`);
console.log(`Report: ${output}`);
process.exit(errors ? 1 : 0);
