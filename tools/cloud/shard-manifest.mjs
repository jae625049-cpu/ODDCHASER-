import crypto from 'node:crypto';
import fs from 'node:fs';

export function shardRange(totalFrames, index, count) {
  if (!Number.isInteger(totalFrames) || totalFrames < 1) throw new Error(`Invalid totalFrames: ${totalFrames}`);
  if (!Number.isInteger(index) || !Number.isInteger(count) || count < 1 || index < 0 || index >= count) throw new Error(`Invalid shard index/count: ${index}/${count}`);
  const startFrame = Math.floor(totalFrames * index / count);
  const endFrameExclusive = Math.floor(totalFrames * (index + 1) / count);
  return { index, count, startFrame, endFrameExclusive, endFrame: endFrameExclusive - 1, expectedFrames: endFrameExclusive - startFrame };
}

export function sha256Buffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export async function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  await new Promise((resolve, reject) => {
    const stream = fs.createReadStream(filePath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', resolve);
  });
  return hash.digest('hex');
}

export function buildShardManifest({ slug, totalFrames, index, count, width, height, fps, engineSha256, episodeSha256, timingSha256, outputSha256 }) {
  const range = shardRange(totalFrames, index, count);
  return {
    schemaVersion: 1,
    slug,
    ...range,
    width,
    height,
    fps,
    codec: 'h264',
    engineSha256,
    episodeSha256,
    timingSha256,
    outputSha256,
  };
}

export function validateShardManifest(actual, expected) {
  const fields = [
    'schemaVersion', 'slug', 'index', 'count', 'startFrame', 'endFrameExclusive',
    'endFrame', 'expectedFrames', 'width', 'height', 'fps', 'codec',
    'engineSha256', 'episodeSha256', 'timingSha256', 'outputSha256',
  ];
  const errors = [];
  if (!actual || typeof actual !== 'object') return ['manifest is not a JSON object'];
  for (const field of fields) {
    if (actual[field] !== expected[field]) errors.push(`${field}: artifact=${String(actual[field])}, expected=${String(expected[field])}`);
  }
  return errors;
}
