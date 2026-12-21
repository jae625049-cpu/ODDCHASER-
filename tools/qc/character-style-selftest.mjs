#!/usr/bin/env node
// Character-style regression checks. No rendering/browser is started by this test.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const actor = read('src/engine/actor.ts');
const stickman = read('src/engine/Stickman.tsx');
const types = read('src/types.ts');
const crowd = read('src/engine/CrowdField.tsx');
const cast = read('src/cast.ts');
const materials = read('src/engine/materials.ts');

const dimBlock = actor.match(/export const DIM = \{([\s\S]*?)\};/);
assert.ok(dimBlock, 'actor skeleton dimension block was not found');
const dims = Object.fromEntries([...dimBlock[1].matchAll(/\b(thigh|shin|foot|torso|headR|shoulderW|hipW|upperArm|forearm|limbR)\s*:\s*([0-9.]+)/g)].map(m => [m[1], Number(m[2])]));
for (const key of ['thigh','shin','foot','torso','headR','shoulderW','hipW','upperArm','forearm','limbR']) assert.ok(Number.isFinite(dims[key]), `missing actor dimension ${key}`);
const standingHeight = dims.thigh + dims.shin + dims.foot + dims.torso + dims.headR * 1.84;
const headShare = (dims.headR * 2) / standingHeight;
assert.ok(standingHeight >= 1.65 && standingHeight <= 1.82, `adult body height ${standingHeight.toFixed(3)}m drifted from expected scale`);
assert.ok(headShare >= 0.30 && headShare <= 0.36, `head share ${(headShare*100).toFixed(1)}% is outside cartoon reference profile`);
assert.ok(dims.limbR >= 0.038 && dims.shoulderW >= 0.145, 'limbs or shoulder span regressed to thin stick geometry');

for (const marker of ['const CartoonHand', 'finger-', 'knuckle-', 'headphone-band', "hair === 'curly'", 'sleeve && <O g={sphere}', 's={[0.058, 0.06, 0.058]}']) {
  assert.ok(stickman.includes(marker), `missing articulated cartoon feature: ${marker}`);
}
assert.ok(materials.includes("return toon('#020203'"), 'the production skin/ink material must remain near-pure black');
assert.ok(stickman.includes('const ink = ghostMat || inkMaterial();'), 'head, body and exposed limbs must keep using the black ink material');
assert.ok(types.includes('hairColor?: string') && types.includes('headphones?: string'), 'cast type does not expose hair colour and headset options');
assert.ok(cast.includes("headphones: '#30394A'"), 'production cast has no headset-equipped identity');
assert.ok(crowd.includes('SphereGeometry(0.205') && crowd.includes('CapsuleGeometry(0.032'), 'background crowd silhouettes no longer share the large-head rounded-limb style');

console.log(`CHARACTER STYLE QC — PASS | head ${(headShare*100).toFixed(1)}% of ${standingHeight.toFixed(2)}m standing height | rounded limbs, articulated hands, hair and accessories`);
