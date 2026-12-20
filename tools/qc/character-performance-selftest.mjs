import assert from "node:assert/strict";
import {
  CHARACTER_ACTIONS,
  sampleCharacterPerformance,
  resolveCharacterOutfit,
} from "../../src/engine/character-performance.mjs";

const expected = [
  "pickup", "putDown", "drink", "eat", "wave", "point", "handshake",
  "give", "receive", "hug", "push", "punch", "block", "dodge", "kick",
];
for (const action of expected) assert.ok(CHARACTER_ACTIONS.includes(action), "missing action: " + action);

const pickup = [{ t: 1, type: "pickup", duration: 1, hand: "R", prop: "cup", target: [0, -0.4, 0.25] }];
assert.equal(sampleCharacterPerformance(pickup, 1.3).handPose, "open");
assert.equal(sampleCharacterPerformance(pickup, 1.8).heldProps.R, "cup");
assert.equal(sampleCharacterPerformance(pickup, 1.8).reachTo[1], -0.4);

const drink = [{ t: 2, type: "drink", duration: 1, hand: "L" }];
const sip = sampleCharacterPerformance(drink, 2.5);
assert.equal(sip.reachTo, "mouth");
assert.equal(sip.heldProps.L, "cup");
assert.ok(sip.mouthOpen > 0);

const punch = [{ t: 0, type: "punch", duration: 1 }];
assert.ok(sampleCharacterPerformance(punch, 0.5).weight > sampleCharacterPerformance(punch, 0.05).weight);
assert.equal(sampleCharacterPerformance(punch, 2).action, undefined);

const release = [
  { t: 0, type: "pickup", duration: 0.5, prop: "book" },
  { t: 1, type: "putDown", duration: 0.5, hand: "R" },
];
assert.equal(sampleCharacterPerformance(release, 0.4).heldProps.R, "book");
assert.equal(sampleCharacterPerformance(release, 1.45).heldProps.R, undefined);

const canonical = { top: "hoodie", topColor: "#6f45b8" };
assert.equal(resolveCharacterOutfit(canonical, "hero", { top: "suit" }), canonical);
assert.deepEqual(resolveCharacterOutfit(canonical, "merchant", { top: "suit" }), { top: "suit", topColor: "#6f45b8" });

console.log("CHARACTER PERFORMANCE SELFTEST: all checks passed");
