// Browser-backed smoke render: exercises representative sections of the timeline at exact 1080p60.
 // Each sample is one second (60 frames) at the beginning, midpoint and end of the episode.
 // Usage: node tools/cloud/preflight-render.mjs <slug>
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { buildSampleWindows, validateSmokeStream } from "./preflight-render-core.mjs";

const [slug] = process.argv.slice(2);
if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  console.error("Usage: node tools/cloud/preflight-render.mjs <slug>");
  process.exit(2);
}
const root = process.cwd();
const episodePath = path.join(root, "public", "episodes", slug, "episode.json");
const timingPath = path.join(root, "public", "episodes", slug, "timing.json");
const episode = JSON.parse(fs.readFileSync(episodePath, "utf8"));
const timing = JSON.parse(fs.readFileSync(timingPath, "utf8"));
if (Number(episode.fps) !== 60 || Number(timing.fps) !== 60) {
  throw new Error("Preflight requires episode.json and timing.json to both be exactly 60 FPS.");
}
const totalSeconds = Number(timing.total);
if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) throw new Error("timing.total must be a positive finite duration.");
const totalFrames = Math.ceil(totalSeconds * 60);
const samples = buildSampleWindows(totalFrames, 60);
const outputDir = path.join(root, "out", "preflight");
fs.mkdirSync(outputDir, { recursive: true });
const reports = [];

for (const sample of samples) {
  const output = path.join(outputDir, slug + "-smoke-" + sample.label + "-60f.mp4");
  fs.rmSync(output, { force: true });
  const render = spawnSync("npx", [
    "remotion", "render", "Episode", output,
    "--props=" + JSON.stringify({ slug, hasMix: false }),
    "--frames=" + sample.startFrame + "-" + sample.endFrame,
    "--codec=h264", "--crf=18", "--pixel-format=yuv420p",
    "--concurrency=2", "--log=error", "--gl=swangle", "--muted",
    ...(process.env.ODDCHASER_CHROME ? ["--browser-executable=" + process.env.ODDCHASER_CHROME] : []),
  ], { cwd: root, stdio: "inherit" });
  if (render.error) throw render.error;
  if (render.status !== 0) throw new Error("Chromium-backed " + sample.label + " smoke render failed with exit code " + render.status + ".");
  if (!fs.existsSync(output) || fs.statSync(output).size < 1024) throw new Error("Smoke render did not produce a valid MP4: " + output);

  const probe = spawnSync("ffprobe", [
    "-v", "error", "-select_streams", "v:0", "-count_frames",
    "-show_entries", "stream=codec_name,width,height,r_frame_rate,avg_frame_rate,nb_read_frames",
    "-of", "json", output,
  ], { encoding: "utf8" });
  if (probe.error) throw probe.error;
  if (probe.status !== 0) throw new Error("ffprobe failed on " + sample.label + " smoke video: " + probe.stderr);
  const stream = JSON.parse(probe.stdout).streams?.[0];
  const verified = validateSmokeStream(stream, sample.frameCount, 60, 1920, 1080);
  reports.push({
    ...sample,
    output: path.relative(root, output),
    bytes: fs.statSync(output).size,
    stream: verified,
  });
}

const report = {
  status: "PASS",
  slug,
  browserRender: true,
  width: 1920,
  height: 1080,
  fps: 60,
  totalFrames,
  durationSeconds: totalSeconds,
  samples: reports,
};
const reportPath = path.join(outputDir, slug + "-smoke-report.json");
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ ...report, report: path.relative(root, reportPath) }, null, 2));
