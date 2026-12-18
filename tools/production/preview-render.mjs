// Full-episode review render at half resolution. This is intentionally separate from final rendering.
// Usage: node tools/production/preview-render.mjs <slug> [--muted]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const [slug, ...flags] = process.argv.slice(2);
if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  console.error('Usage: node tools/production/preview-render.mjs <slug> [--muted]');
  process.exit(2);
}
const root = process.cwd();
const episodePath = path.join(root, 'public', 'episodes', slug, 'episode.json');
const timingPath = path.join(root, 'public', 'episodes', slug, 'timing.json');
for (const p of [episodePath, timingPath]) if (!fs.existsSync(p)) throw new Error(`Missing required file: ${path.relative(root, p)}`);
const episode = JSON.parse(fs.readFileSync(episodePath, 'utf8'));
const timing = JSON.parse(fs.readFileSync(timingPath, 'utf8'));
if (!Array.isArray(episode.shots) || !episode.shots.length) throw new Error('Episode has no shots.');
if (!Array.isArray(timing.shots) || timing.shots.length !== episode.shots.length) throw new Error('Episode/timing shot count mismatch.');
if (Number(episode.fps) !== 60 || Number(timing.fps) !== 60) throw new Error('Preview requires a consistent 60 FPS episode and timing file.');
const outDir = path.join(root, 'out', 'preview');
fs.mkdirSync(outDir, { recursive: true });
const output = path.join(outDir, `${slug}-preview-540p.mp4`);
const started = new Date().toISOString();
const args = [
  'remotion', 'render', 'Episode', output,
  `--props=${JSON.stringify({ slug })}`,
  '--scale=0.5', '--codec=h264', '--crf=24', '--pixel-format=yuv420p',
  '--concurrency=2', '--log=error', '--gl=swangle',
  ...(flags.includes('--muted') ? ['--muted'] : []),
  ...(process.env.ODDCHASER_CHROME ? [`--browser-executable=${process.env.ODDCHASER_CHROME}`] : []),
];
const render = spawnSync('npx', args, { cwd: root, stdio: 'inherit' });
if (render.error) throw render.error;
if (render.status !== 0) throw new Error(`Preview render failed with exit code ${render.status}.`);
if (!fs.existsSync(output) || fs.statSync(output).size < 20_000) throw new Error('Preview MP4 is missing or unexpectedly small.');
const probe = spawnSync('ffprobe', ['-v','error','-show_entries','format=duration:stream=codec_type,codec_name,width,height,avg_frame_rate','-of','json',output], { encoding: 'utf8' });
if (probe.error) throw probe.error;
if (probe.status !== 0) throw new Error(`ffprobe failed: ${probe.stderr}`);
const data = JSON.parse(probe.stdout);
const video = data.streams?.find(s => s.codec_type === 'video');
const audio = data.streams?.find(s => s.codec_type === 'audio');
const duration = Number(data.format?.duration);
if (!video || video.codec_name !== 'h264' || Number(video.width) !== 960 || Number(video.height) !== 540 || video.avg_frame_rate !== '60/1') {
  throw new Error(`Preview video stream mismatch: ${JSON.stringify(video)}; expected H.264 960x540 60 FPS.`);
}
if (!Number.isFinite(duration) || duration <= 0) throw new Error('Preview duration is invalid.');
const manifest = {
  status: 'PREVIEW_RENDERED_REQUIRES_HUMAN_REVIEW', slug, startedAt: started,
  completedAt: new Date().toISOString(), output: path.relative(root, output), bytes: fs.statSync(output).size,
  width: Number(video.width), height: Number(video.height), fps: 60, durationSeconds: duration,
  audioStreamPresent: Boolean(audio), muted: flags.includes('--muted'),
  note: 'This is a review preview, not a final release. Watch the complete video and inspect contact sheets before final rendering.'
};
fs.writeFileSync(path.join(outDir, `${slug}-preview-manifest.json`), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify(manifest, null, 2));
