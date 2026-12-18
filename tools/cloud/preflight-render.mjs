// Browser-backed smoke render: proves Chromium + Remotion + Three.js can produce real 1080p60 frames.
// Usage: node tools/cloud/preflight-render.mjs <slug>
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const [slug] = process.argv.slice(2);
if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  console.error('Usage: node tools/cloud/preflight-render.mjs <slug>');
  process.exit(2);
}
const root = process.cwd();
const episode = JSON.parse(fs.readFileSync(path.join(root, 'public', 'episodes', slug, 'episode.json'), 'utf8'));
const timing = JSON.parse(fs.readFileSync(path.join(root, 'public', 'episodes', slug, 'timing.json'), 'utf8'));
if (Number(episode.fps) !== 60 || Number(timing.fps) !== 60) throw new Error('Preflight requires episode.json and timing.json to both be 60 FPS.');
const outputDir = path.join(root, 'out', 'preflight');
fs.mkdirSync(outputDir, { recursive: true });
const output = path.join(outputDir, `${slug}-smoke-3-frames.mp4`);
fs.rmSync(output, { force: true });
const render = spawnSync('npx', [
  'remotion', 'render', 'Episode', output,
  `--props=${JSON.stringify({ slug })}`,
  '--frames=0-2', '--codec=h264', '--crf=18', '--pixel-format=yuv420p',
  '--concurrency=2', '--log=error', '--gl=swangle', '--muted',
  ...(process.env.ODDCHASER_CHROME ? [`--browser-executable=${process.env.ODDCHASER_CHROME}`] : []),
], { cwd: root, stdio: 'inherit' });
if (render.error) throw render.error;
if (render.status !== 0) throw new Error(`Chromium-backed preflight render failed with exit code ${render.status}.`);
if (!fs.existsSync(output) || fs.statSync(output).size < 1024) throw new Error('Preflight render did not produce a valid MP4.');
const probe = spawnSync('ffprobe', [
  '-v', 'error', '-select_streams', 'v:0', '-count_frames',
  '-show_entries', 'stream=codec_name,width,height,r_frame_rate,avg_frame_rate,nb_read_frames',
  '-of', 'json', output,
], { encoding: 'utf8' });
if (probe.error) throw probe.error;
if (probe.status !== 0) throw new Error(`ffprobe failed on preflight video: ${probe.stderr}`);
const stream = JSON.parse(probe.stdout).streams?.[0];
if (!stream) throw new Error('Preflight MP4 contains no video stream.');
const fps = value => {
  const [n, d] = String(value || '').split('/').map(Number);
  return d ? n / d : NaN;
};
const actualFrames = Number(stream.nb_read_frames);
if (stream.codec_name !== 'h264' || Number(stream.width) !== 1920 || Number(stream.height) !== 1080 || actualFrames !== 3 ||
    Math.abs(fps(stream.avg_frame_rate) - 60) > 1e-6 || Math.abs(fps(stream.r_frame_rate) - 60) > 1e-6) {
  throw new Error(`Preflight output mismatch: ${JSON.stringify(stream)}. Expected H.264, 1920x1080, 60 FPS, 3 frames.`);
}
console.log(JSON.stringify({ status: 'PASS', browserRender: true, width: 1920, height: 1080, fps: 60, frames: 3, output: path.relative(root, output) }, null, 2));
