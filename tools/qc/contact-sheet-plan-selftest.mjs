import assert from 'node:assert/strict';
import { planContactSheets } from './contact-sheet-plan.mjs';

for (const [samples, perSheet, expectedSheets] of [
  [1, 15, 1],
  [15, 15, 1],
  [16, 15, 2],
  [1125, 15, 75],
  [1126, 15, 76],
]) {
  const plan = planContactSheets(samples, perSheet);
  assert.equal(plan.sheetCount, expectedSheets, `sheet count for ${samples} samples`);
  assert.equal(plan.tiledFrameCapacity, expectedSheets * perSheet);
  // Even if fps rounding drops the final real sample, the safety pad must still
  // provide enough frames to flush every expected sheet.
  assert.ok(samples - 1 + plan.paddingFrames >= plan.tiledFrameCapacity);
  assert.equal(plan.paddingFrames, plan.tiledFrameCapacity - samples + perSheet);
}
assert.throws(() => planContactSheets(0), /positive safe integer/);
assert.throws(() => planContactSheets(10, 0), /positive safe integer/);
console.log('CONTACT SHEET PLAN SELFTEST PASS');
