// Deterministic frame windows and media-stream validation for the browser-backed smoke render.
export function buildSampleWindows(totalFrames, framesPerSample = 60) {
  if (!Number.isSafeInteger(totalFrames) || totalFrames < 1) {
    throw new RangeError("totalFrames must be a positive safe integer.");
  }
  if (!Number.isSafeInteger(framesPerSample) || framesPerSample < 1) {
    throw new RangeError("framesPerSample must be a positive safe integer.");
  }
  const frameCount = Math.min(totalFrames, framesPerSample);
  const maxStart = totalFrames - frameCount;
  const candidates = [
    { label: "start", startFrame: 0 },
    { label: "middle", startFrame: Math.floor(maxStart / 2) },
    { label: "end", startFrame: maxStart },
  ];
  const seen = new Set();
  return candidates.filter(sample => {
    if (seen.has(sample.startFrame)) return false;
    seen.add(sample.startFrame);
    return true;
  }).map(sample => ({
    ...sample,
    endFrame: sample.startFrame + frameCount - 1,
    frameCount,
  }));
}

function parseRate(value) {
  const parts = String(value || "").split("/").map(Number);
  if (parts.length !== 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1]) || parts[1] <= 0) {
    return NaN;
  }
  return parts[0] / parts[1];
}

export function validateSmokeStream(stream, expectedFrames, fps = 60, width = 1920, height = 1080) {
  if (!stream || typeof stream !== "object") throw new Error("Smoke MP4 has no video stream.");
  const actualFrames = Number(stream.nb_read_frames);
  const avg = parseRate(stream.avg_frame_rate);
  const nominal = parseRate(stream.r_frame_rate);
  const failures = [];
  if (stream.codec_name !== "h264") failures.push("codec must be h264");
  if (Number(stream.width) !== width || Number(stream.height) !== height) failures.push("resolution must be " + width + "x" + height);
  if (actualFrames !== expectedFrames) failures.push("frame count must be exactly " + expectedFrames + " (got " + actualFrames + ")");
  if (!Number.isFinite(avg) || Math.abs(avg - fps) > 1e-6) failures.push("average frame rate must be exactly " + fps + "/1");
  if (!Number.isFinite(nominal) || Math.abs(nominal - fps) > 1e-6) failures.push("nominal frame rate must be exactly " + fps + "/1");
  if (failures.length) throw new Error("Smoke MP4 validation failed: " + failures.join("; ") + ". Probe: " + JSON.stringify(stream));
  return {
    codec: stream.codec_name,
    width: Number(stream.width),
    height: Number(stream.height),
    fps,
    frames: actualFrames,
    avgFrameRate: stream.avg_frame_rate,
    nominalFrameRate: stream.r_frame_rate,
  };
}
