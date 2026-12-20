import assert from "node:assert/strict";
import {
  CHARACTER_ACTIONS,
  CHARACTER_WARDROBE_PRESETS,
  sampleCharacterPerformance,
  resolveCharacterOutfit,
} from "../../src/engine/character-performance.mjs";

const expected = [
  "walk", "run", "sit", "stand", "reach", "pickup", "hold", "putDown", "release",
  "drink", "eat", "wave", "point", "handshake", "give", "receive", "hug",
  "push", "punch", "block", "dodge", "kick", "talkGesture",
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

const walking = sampleCharacterPerformance([{ t: 0, type: "walk", duration: 2 }], 0.8);
const running = sampleCharacterPerformance([{ t: 0, type: "run", duration: 2 }], 0.8);
assert.equal(walking.gait, "walk");
assert.equal(running.gait, "run");
assert.ok(running.gaitPhase > walking.gaitPhase);

const greeting = sampleCharacterPerformance([{ t: 0, type: "wave", duration: 1 }], 0.4);
assert.equal(greeting.handPose, "open");
assert.ok(greeting.wavePhase > 0);

const greetingHandshake = sampleCharacterPerformance([
  { t: 0, type: "handshake", targetActor: "hero", targetAnchor: "handR" },
], 0.4);
assert.equal(greetingHandshake.targetActor, "hero");
assert.equal(greetingHandshake.targetAnchor, "handR");

const eating = sampleCharacterPerformance([{ t: 0, type: "eat", duration: 1 }], 0.4);
assert.equal(eating.reachTo, "mouth");
assert.equal(eating.heldProps.R, "sandwich");
assert.ok(eating.mouthOpen > 0);

const supportedSequence = sampleCharacterPerformance([
  { t: 1, type: "sit", duration: 0.9 },
  { t: 4, type: "stand", duration: 0.85 },
], 2);
assert.equal(supportedSequence.supportEnterAt, 1);
assert.equal(supportedSequence.supportEnterDuration, 0.9);
assert.equal(supportedSequence.supportReleaseAt, undefined);
const standingSequence = sampleCharacterPerformance([
  { t: 1, type: "sit", duration: 0.9 },
  { t: 4, type: "stand", duration: 0.85 },
], 4.4);
assert.equal(standingSequence.supportReleaseAt, 4);
assert.equal(standingSequence.supportReleaseDuration, 0.85);

const release = [
  { t: 0, type: "pickup", duration: 0.5, prop: "book" },
  { t: 1, type: "putDown", duration: 0.5, hand: "R" },
];
assert.equal(sampleCharacterPerformance(release, 0.4).heldProps.R, "book");
assert.equal(sampleCharacterPerformance(release, 1.45).heldProps.R, undefined);

const canonical = { top: "hoodie", topColor: "#6f45b8" };
assert.equal(resolveCharacterOutfit(canonical, "hero", { top: "suit" }, "formal"), canonical);
assert.deepEqual(resolveCharacterOutfit(canonical, "merchant", { top: "suit" }), { top: "suit", topColor: "#6f45b8" });
for (const preset of ["casual", "sporty", "formal", "work", "winter", "rain", "medical", "chef"]) {
  assert.ok(CHARACTER_WARDROBE_PRESETS[preset]?.top, "missing wardrobe preset: " + preset);
}
const outfittedMerchant = resolveCharacterOutfit(canonical, "merchant", undefined, "formal");
assert.equal(outfittedMerchant.top, "suit");
assert.equal(outfittedMerchant.bottom, "pants");

// Guard the production wiring: cues must reach the evaluator and the existing hand-bone renderer.
const fs = await import("node:fs");
const sceneSource = fs.readFileSync(new URL("../../src/episode/scene.ts", import.meta.url), "utf8");
assert.match(sceneSource, /claimedHeldPropInstances/);
assert.match(sceneSource, /state\.heldProps/);
const actorSource = fs.readFileSync(new URL("../../src/engine/actor.ts", import.meta.url), "utf8");
const stickmanSource = fs.readFileSync(new URL("../../src/engine/Stickman.tsx", import.meta.url), "utf8");
const typeSource = fs.readFileSync(new URL("../../src/types.ts", import.meta.url), "utf8");
const rigSource = fs.readFileSync(new URL("../../src/engine/rig.ts", import.meta.url), "utf8");

assert.match(typeSource, /performance\?: CharacterAction\[\]/);
assert.match(sceneSource, /performance: a\.performance\?\.map\(action => \(\{ \.\.\.action, t: cue\(/);
assert.ok(sceneSource.includes("const actorAnchor = /^actor:(.+):(head|headTop|chest|hips|handL|handR)$/"));
assert.match(actorSource, /sampleCharacterPerformance\(a\.performance, t, a\.hold\)/);
assert.match(actorSource, /withReach\(/);
assert.match(actorSource, /const renderedActor = \{ \.\.\.a, hold: heldProps \}/);
assert.match(stickmanSource, /s\.spec\.hold\?\.\[side\]/);
for (const pose of ["drink", "eat", "handshake", "push", "block", "dodge", "kick"]) {
  assert.ok(rigSource.includes(pose + ": P({"), "missing acting pose: " + pose);
}
assert.doesNotMatch(actorSource, /Stickman\.tsx/);
assert.match(actorSource, /performance\.supportEnterAt/);
assert.match(actorSource, /performance\.supportReleaseAt/);
assert.match(actorSource, /performance\.gait && !loco\.moving/);
assert.match(actorSource, /Blend the IK solution by the action envelope/);

const { loadTs } = await import("../qc/node-harness.mjs");
const { directActorPerformance } = await loadTs("src/episode/director.ts");
const actionDirected = directActorPerformance({
  id: "ep1-shot-17",
  set: "cafe",
  vo: "The hero picked up a cup and drank.",
}, [{ id: "hero", acting: { role: "hero", mode: "auto" } }], 3);
assert.deepEqual(actionDirected[0].performance.map(action => action.type), ["pickup", "drink"]);
assert.equal(actionDirected[0].performance[0].prop, "cup");

const propTargeted = directActorPerformance({
  id: "ep1-shot-17b",
  set: "cafe",
  vo: "The hero picked up a cup.",
  props: [{ type: "cup", pos: [0.25, 0.84, 0.52] }],
}, [{ id: "hero", pos: [0, 0, 0], rot: 0 }], 2.5);
assert.deepEqual(propTargeted[0].performance[0].target, [0.25, 0.84, 0.52]);

const interactionDirected = directActorPerformance({
  id: "ep1-shot-18",
  set: "cafe",
  vo: "The two characters shook hands.",
}, [
  { id: "hero", acting: { role: "hero", mode: "auto" } },
  { id: "merchant", acting: { role: "merchant", mode: "auto" } },
], 3);
assert.equal(interactionDirected[0].performance[0].type, "handshake");
assert.equal(interactionDirected[0].performance[0].targetActor, "merchant");
assert.equal(interactionDirected[1].performance[0].type, "handshake");
assert.equal(interactionDirected[1].performance[0].targetActor, "hero");

const fullSequence = directActorPerformance({
  id: "ep1-shot-19",
  set: "cafe",
  vo: "The hero walked into the room, sat down, picked up a cup, and drank.",
}, [{
  id: "hero",
  pos: [0, 0, 0],
  rot: 0,
  acting: { role: "hero", mode: "auto" },
}], 3.6);
assert.deepEqual(fullSequence[0].performance.map(action => action.type), ["walk", "sit", "pickup", "drink"]);
assert.equal(fullSequence[0].path, undefined, "director must not invent an unvalidated travel route");

const explicitPerformance = directActorPerformance({
  id: "ep1-shot-20",
  set: "cafe",
  vo: "No narration.",
}, [{
  id: "hero",
  pos: [2, 0, 3],
  rot: 90,
  performance: [{ t: 0, type: "run", duration: 1 }],
}], 2);
assert.equal(explicitPerformance[0].path, undefined);
assert.equal(explicitPerformance[0].performance[0].type, "run");

const routedRun = directActorPerformance({
  id: "ep1-shot-21",
  set: "cafe",
  vo: "No narration.",
}, [{
  id: "hero",
  pos: [0, 0, 0],
  path: [{ t: 0.5, pos: [0, 0, 0] }, { t: 1.5, pos: [0, 0, 1], gait: "walk" }],
  performance: [{ t: 0.6, type: "run", duration: 0.8 }],
}], 2);
assert.equal(routedRun[0].path[1].gait, "run", "run cue must change gait on an existing route segment");

console.log("CHARACTER PERFORMANCE SELFTEST: all checks passed");
