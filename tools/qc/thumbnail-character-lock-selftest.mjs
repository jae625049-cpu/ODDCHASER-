#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root=process.cwd();
const readJson=rel=>JSON.parse(fs.readFileSync(path.join(root,rel),"utf8"));
const prompt=readJson("thumbnails/prompt_template.json");
const config=readJson("thumbnails/config.json");
const refs=readJson("thumbnails/refs/refs.json");
const brief=readJson("thumbnails/swap-pilot/brief.json");
const cast=fs.readFileSync(path.join(root,"src/cast.ts"),"utf8");
const model=fs.readFileSync(path.join(root,"src/engine/Stickman.tsx"),"utf8");

assert.match(prompt.main_character.identity,/pure-black Stickman/i);
assert.match(prompt.main_character.identity,/cream crescent/i);
assert.match(prompt.main_character.face.rule,/cream-crescent/i);
assert.match(prompt.main_character.wardrobe_lock.hero,/no clothing/i);
assert.match(prompt.main_character.wardrobe_lock.hero,/no hoodie/i);
assert.match(prompt.main_character.wardrobe_lock.supporting_cast,/exact registered design/i);
assert.equal(prompt.main_character.hoodie,undefined,"hero prompt must not define a hoodie");
assert.match(cast,/hero:\s*\{\s*name:\s*'Hero',\s*top:\s*'none',\s*bottom:\s*'none'/);
assert.match(model,/matte black sphere head/i);
assert.match(config.note,/canonical pure-black Stickman hero/i);
assert.match(refs.note,/visual-style, lighting, composition and typography references only/i);
assert.match(JSON.stringify(brief),/canonical pure-black Stickman hero/i);
assert.doesNotMatch(JSON.stringify(prompt),/red hoodie|blue hoodie|red-hoodie mascot|hoodie must always be red/i);
assert.doesNotMatch(JSON.stringify(brief),/red hoodie|blue hoodie|red-hoodie mascot|green hoodie|coloured hoodies/i);
assert.equal(prompt.typography_system.layout.rotation.maximum,"0 degrees");
assert.equal(prompt.typography_system.layout.rotation.rule,"Rotation is forbidden. Keep every text baseline perfectly horizontal.");
assert.match(prompt.final_directive.typography_geometry_is_non_negotiable,/zero rotation/i);
console.log("THUMBNAIL CHARACTER LOCK — PASS | canonical hero silhouette/face/wardrobe | registered supporting cast | zero-degree typography");
