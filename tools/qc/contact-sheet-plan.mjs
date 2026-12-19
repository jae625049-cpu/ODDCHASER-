// Pure planning helper for dense visual-review contact sheets.
export function planContactSheets(sampleCount, perSheet = 15) {
  if (!Number.isSafeInteger(sampleCount) || sampleCount < 1) {
    throw new RangeError('sampleCount must be a positive safe integer.');
  }
  if (!Number.isSafeInteger(perSheet) || perSheet < 1) {
    throw new RangeError('perSheet must be a positive safe integer.');
  }
  const sheetCount = Math.ceil(sampleCount / perSheet);
  const unusedSlots = sheetCount * perSheet - sampleCount;
  // One extra full tile protects against fps rounding at EOF; tpad is placed
  // after metadata so these blank cells cannot pollute visual-signal metrics.
  const paddingFrames = unusedSlots + perSheet;
  return { sheetCount, paddingFrames, tiledFrameCapacity: sheetCount * perSheet };
}
