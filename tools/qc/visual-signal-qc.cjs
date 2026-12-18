#!/usr/bin/env node
// Frame-sampled exposure signal analysis. Advisory only: intentionally dark scenes are not failures.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const video = process.argv[2];
const output = process.argv[3] || (video ? `${video}.visual-signal.json` : null);
if (!video || !output) { console.error('Usage: node tools/qc/visual-signal-qc.cjs <video.mp4> [report.json]'); process.exit(2); }
if (!fs.existsSync(video)) throw new Error(`Video not found: ${video}`);
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'oddchaser-signal-'));
const metadata = path.join(dir,'signal.txt');
try {
  const r = spawnSync('ffmpeg',['-hide_banner','-v','error','-i',video,'-vf',`fps=1,signalstats,metadata=print:file=${metadata}`,'-an','-f','null','-'],{encoding:'utf8',maxBuffer:20*1024*1024});
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(r.stderr || `ffmpeg exited ${r.status}`);
  const raw = fs.existsSync(metadata) ? fs.readFileSync(metadata,'utf8') : '';
  const samples = [];
  for (const block of raw.split(/(?=frame:\d+)/)) {
    const t = block.match(/pts_time:([\d.]+)/);
    const y = block.match(/lavfi\.signalstats\.YAVG=([\d.]+)/);
    const hi = block.match(/lavfi\.signalstats\.YHIGH=([\d.]+)/);
    const low = block.match(/lavfi\.signalstats\.YLOW=([\d.]+)/);
    if (t && y) samples.push({ seconds:Number(t[1]), yavg:Number(y[1]), ylow:low?Number(low[1]):null, yhigh:hi?Number(hi[1]):null });
  }
  const dark = samples.filter(s=>s.yavg < 24);
  const bright = samples.filter(s=>s.yavg > 232);
  const darkRuns=[];
  let run=[];
  for (const s of samples) {
    if (s.yavg < 24) run.push(s);
    else { if (run.length>=2) darkRuns.push({start:run[0].seconds,end:run.at(-1).seconds,count:run.length}); run=[]; }
  }
  if (run.length>=2) darkRuns.push({start:run[0].seconds,end:run.at(-1).seconds,count:run.length});
  const report={tool:'ODDCHASER Visual Signal QC',video,sampling:'1 frame per second',sampleCount:samples.length,darkSampleCount:dark.length,brightSampleCount:bright.length,meanLuma:samples.length?Number((samples.reduce((a,b)=>a+b.yavg,0)/samples.length).toFixed(2)):null,possibleDarkRuns:darkRuns,possibleHighlightClipping:bright.map(s=>s.seconds),samples,notes:['Signal analysis is advisory; dark, bright or static imagery may be intentional.','A visual contact-sheet review is still required.']};
  fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});
  fs.writeFileSync(output,JSON.stringify(report,null,2));
  console.log(`VISUAL SIGNAL QC — ${samples.length} samples | ${dark.length} dark candidates | ${bright.length} bright candidates`);
  console.log(`Report: ${output}`);
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
