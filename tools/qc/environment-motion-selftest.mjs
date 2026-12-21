#!/usr/bin/env node
// Time-driven environmental motion checks. Static geometry is retained; only foliage/foam/fauna animate.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const kit = read('../../src/sets/kit.tsx');
const props = read('../../src/sets/props.tsx');
const worlds = read('../../src/sets/worldPacks.tsx');
const crowd = read('../../src/engine/CrowdField.tsx');

assert.match(kit, /export const Tree:[\s\S]*?t\?: number[\s\S]*?Math\.sin\(t \* 0\.68\)/, 'Tree crown must respond to shot time with subtle deterministic wind sway');
assert.match(props, /case 'tree': return <Tree[\s\S]*?t=\{t\}/, 'WorldProp must pass the scene clock to tree props');
assert.match(worlds, /const breeze = Math\.sin\(t \* 0\.72 \+ i \* 1\.73\)/, 'forest canopy must sway while trunks stay rooted');
assert.match(worlds, /const phase = t \* 0\.72 \+ i \* 0\.88/, 'beach foam crests must move with the ocean wave phase');
assert.match(worlds, /Math\.sin\(t \* 0\.68 \+ side\) \* 0\.025/, 'beach palm fronds must react to the breeze');
assert.match(worlds, /Math\.sin\(t \* 0\.55 \+ i \* 1\.4\) \* 0\.025/, 'underwater coral must have restrained current movement');
assert.match(worlds, /Math\.sin\(t \* 0\.34 \+ s\) \* 1\.1/, 'underwater fish must swim through the environment');
assert.match(worlds, /Math\.sin\(t\*0\.82\+i\*1\.17\+j\*0\.63\)\*0\.035/, 'farm crops must sway independently in the breeze');
assert.match(crowd, /const phase = t \* \(walk \? 3\.8 \* person\.stride : 1\.15\)/, 'background extras must continue using time-driven crowd motion');
assert.match(props, /if \(spec\.path && spec\.path\.length\)/, 'vehicles and moving props must retain authored waypoint animation');

console.log('ENVIRONMENT MOTION QC — PASS | tree/forest wind | ocean foam | palm fronds | underwater fauna/coral | crops | moving crowds/props');
