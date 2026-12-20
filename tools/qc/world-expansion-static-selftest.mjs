import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const env = JSON.parse(fs.readFileSync(path.join(root,'data/engine/cinematic-environments.json'),'utf8'));
const rules = JSON.parse(fs.readFileSync(path.join(root,'data/engine/director-rules.json'),'utf8'));
const layout = fs.readFileSync(path.join(root,'src/sets/cine/layout.ts'),'utf8');
const required = ['doomsdayBunker','familyHome','celebrationHall','aquarium','castleCourtyard','themePark','harbor','greenhouse','redRockCanyon'];
const failures=[];
for(const id of required){
  const entry=env.environments[id];
  if(!entry) failures.push(`missing environment registry entry: ${id}`);
  else if(!new RegExp(`\\b${entry.template}: \\{`).test(layout)) failures.push(`missing layout template: ${entry.template}`);
}
for(const id of ['doomsday-bunker','family-home','celebration-hall','aquarium-gallery','medieval-castle','amusement-park','commercial-harbor','botanical-glasshouse','red-rock-canyon']){
  const rule=rules.environmentRules.find(x=>x.id===id);
  if(!rule) failures.push(`missing director rule: ${id}`);
  else if(!env.environments[rule.set.replace(/^cine_/,'')]) failures.push(`director rule points to unknown environment: ${rule.set}`);
  else if(!rule.keywords?.length || !rule.mark) failures.push(`incomplete director rule: ${id}`);
}
if(Object.keys(env.environments).length < 34) failures.push(`expected at least 34 registered environments after the six-world expansion, found ${Object.keys(env.environments).length}`);
if(failures.length){console.error(failures.join('\n'));process.exit(1)}
console.log(`PASS: ${Object.keys(env.environments).length} registered environments; 9 required reference/expansion environments; 9 director routes.`);
