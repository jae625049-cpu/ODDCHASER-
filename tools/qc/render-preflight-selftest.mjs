import assert from "node:assert/strict";
import { buildSampleWindows, validateSmokeStream } from "../cloud/preflight-render-core.mjs";

const windows = buildSampleWindows(33761, 60);
assert.deepEqual(windows.map(x => x.label), ["start", "middle", "end"]);
assert.deepEqual(windows.map(x => x.startFrame), [0, 16850, 33701]);
assert.ok(windows.every(x => x.frameCount === 60 && x.endFrame - x.startFrame + 1 === 60));
assert.equal(buildSampleWindows(60, 60).length, 1);
assert.equal(buildSampleWindows(120, 60).length, 3); // start, overlapping middle and end windows
assert.throws(() => buildSampleWindows(0, 60), /totalFrames/);
assert.throws(() => buildSampleWindows(100, 0), /framesPerSample/);

const valid = {
  codec_name: "h264", width: 1920, height: 1080,
  avg_frame_rate: "60/1", r_frame_rate: "60/1", nb_read_frames: "60",
};
assert.deepEqual(validateSmokeStream(valid, 60), {
  codec: "h264", width: 1920, height: 1080, fps: 60, frames: 60,
  avgFrameRate: "60/1", nominalFrameRate: "60/1",
});
assert.throws(() => validateSmokeStream({ ...valid, nb_read_frames: "59" }, 60), /frame count/);
assert.throws(() => validateSmokeStream({ ...valid, avg_frame_rate: "30/1" }, 60), /average frame rate/);
assert.throws(() => validateSmokeStream({ ...valid, r_frame_rate: "60000/1001" }, 60), /nominal frame rate/);
console.log("RENDER PREFLIGHT SELFTEST: PASS | sampled frame windows | strict H.264 1080p60 metadata | frame-count rejection");
