import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const env = JSON.parse(fs.readFileSync(path.join(root,'data/engine/cinematic-environments.json'),'utf8'));
const rules = JSON.parse(fs.readFileSync(path.join(root,'data/engine/director-rules.json'),'utf8'));
const layout = fs.readFileSync(path.join(root,'src/sets/cine/layout.ts'),'utf8');
const required = ['doomsdayBunker','familyHome','celebrationHall','jewelryStore','electronicsStore','fashionBoutique','carShowroom','policeInterrogation','subwayCarriage','bankVault'];
const failures=[];
for(const id of required){
  const entry=env.environments[id];
  if(!entry) failures.push(`missing environment registry entry: ${id}`);
  else if(!new RegExp(`\\b${entry.template}: \\{`).test(layout)) failures.push(`missing layout template: ${entry.template}`);
}
for(const id of ['doomsday-bunker','family-home','celebration-hall','jewelry-store','electronics-store','fashion-boutique','car-showroom','police-interrogation','subway-carriage','bank-vault']){
  const rule=rules.environmentRules.find(x=>x.id===id);
  if(!rule) failures.push(`missing director rule: ${id}`);
  else if(!env.environments[rule.set.replace(/^cine_/,'')]) failures.push(`director rule points to unknown environment: ${rule.set}`);
  else if(!rule.keywords?.length || !rule.mark) failures.push(`incomplete director rule: ${id}`);
}
if(Object.keys(env.environments).length!==35) failures.push(`expected 35 environments, found ${Object.keys(env.environments).length}`);
if(failures.length){console.error(failures.join('\n'));process.exit(1)}
console.log(`PASS: ${Object.keys(env.environments).length} registered environments; dedicated retail, showroom, security, metro and vault scenes; 10 required routes/templates.`);
