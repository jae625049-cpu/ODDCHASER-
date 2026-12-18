#!/usr/bin/env node
/** Static contract test for the 13 new procedural world packs. No render-time dependency. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const source = fs.readFileSync(path.join(ROOT, 'src/sets/worldPacks.tsx'), 'utf8');
const indoorRegistry = fs.readFileSync(path.join(ROOT, 'src/sets/indoor.ts'), 'utf8');
const outdoorRegistry = fs.readFileSync(path.join(ROOT, 'src/sets/outdoor.ts'), 'utf8');
const groups = [
  { name: 'indoor', keys: ['laboratory','airportTerminal','subwayStation','officeTower','factory','museum','spaceStation'], registry: '...INDOOR_WORLD_SETS' },
  { name: 'outdoor', keys: ['forest','beach','desert','mountains','farm','underwater'], registry: '...OUTDOOR_WORLD_SETS' },
];
const errors=[];
const checks=[];
for (const group of groups) {
  const file = group.name === 'indoor' ? indoorRegistry : outdoorRegistry;
  if (!file.includes(group.registry)) errors.push(`${group.name}: world pack spread missing from runtime registry`);
  else checks.push(`${group.name} pack is connected to runtime SETS`);
  const start = group.name === 'indoor' ? source.indexOf('export const INDOOR_WORLD_SETS') : source.indexOf('export const OUTDOOR_WORLD_SETS');
  const section = start >= 0 ? source.slice(start, source.indexOf('\n};', start) + 3) : '';
  for (const key of group.keys) {
    const escaped=key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const entry=section.split('\n').find((line) => new RegExp(`^\\s{2}${escaped}:\\s*\\{`).test(line));
    if (!entry) { errors.push(`${key}: no SetDef entry`); continue; }
    const body=entry;
    const component=body.match(/component:\s*([A-Za-z][A-Za-z0-9_]*)/);
    const palette=body.match(/palette:\s*'([^']+)'/);
    const marks=body.match(/marks:\s*\{([^}]+)\}/);
    const description=body.match(/description:\s*'([^']+)'/);
    if (!component || !palette || !marks || !description || !marks[1].trim()) { errors.push(`${key}: component, palette, non-empty named marks and description are required`); continue; }
    if (!new RegExp(`export const ${component[1]}\\s*:`).test(source)) { errors.push(`${key}: component ${component[1]} is not exported`); continue; }
    checks.push(`${key}: ${component[1]} / ${palette[1]} / named marks`);
  }
}
const report={tool:'ODDCHASER World Pack Selftest',status:errors.length?'FAIL':'PASS',checked:checks.length,failed:errors.length,checks,errors};
fs.mkdirSync(path.join(ROOT,'out'),{recursive:true});
fs.writeFileSync(path.join(ROOT,'out/world-pack-selftest.json'),JSON.stringify(report,null,2));
console.log(`WORLD PACK SELFTEST — ${report.status} | ${checks.length} passed | ${errors.length} failed`);
checks.forEach(x=>console.log(`PASS ${x}`));
errors.forEach(x=>console.error(`FAIL ${x}`));
process.exit(errors.length?1:0);
