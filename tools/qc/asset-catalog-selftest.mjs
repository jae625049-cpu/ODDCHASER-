#!/usr/bin/env node
/** Verifies asset catalogue metadata against actual source registries/builders. Node built-ins only. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = p => fs.existsSync(path.join(ROOT, p));
const errors = [], checks = [];
const pass = (n, d='') => checks.push({ name:n, pass:true, detail:d });
const fail = (n, d) => { checks.push({ name:n, pass:false, detail:d }); errors.push(`${n}: ${d}`); };
const lib = JSON.parse(read('data/engine/universal-library.json'));
const assets = JSON.parse(read('data/engine/asset-library.json'));
const presets = JSON.parse(read('data/engine/environment-presets.json'));
const envIds = lib.environments.map(e=>e.id);
const assetEnvIds = assets.environmentPacks.map(e=>e.id);
const presetIds = presets.environments.map(e=>e.id);
const sorted = a => [...a].sort();
const compare = (label,a,b) => {
  const x=sorted([...new Set(a)]), y=sorted([...new Set(b)]);
  const missing=y.filter(v=>!x.includes(v)), stale=x.filter(v=>!y.includes(v));
  if(missing.length||stale.length) fail(label,`missing=[${missing.join(',')}], stale=[${stale.join(',')}]`);
  else pass(label,`${x.length} IDs match`);
};
compare('Environment asset catalogue',envIds,assetEnvIds);
compare('Environment preset catalogue',envIds,presetIds);
const setRegistry=read('src/sets/index.ts');
const propValidation=read('src/episode/validate.ts');
const propIds=[...(propValidation.match(/const PROPS = \[([\s\S]*?)\];/)?.[1]||'').matchAll(/'([^']+)'/g)].map(m=>m[1]);
compare('Scene prop asset catalogue',propIds,assets.sceneProps.map(p=>p.id));
const propsBuilder=read('src/sets/props.tsx');
const worldPropBody=propsBuilder.slice(propsBuilder.indexOf('export const WorldProp'));
const builderCases=new Set([...worldPropBody.matchAll(/case\s+'([^']+)'/g)].map(m=>m[1]));
const unbuiltProps=propIds.filter(id=>!builderCases.has(id));
if(unbuiltProps.length) fail('Scene prop renderer coverage',`no WorldProp builder case for ${unbuiltProps.join(', ')}`);
else pass('Scene prop renderer coverage',`${propIds.length} prop types have explicit renderer cases`);
for(const a of [...assets.environmentPacks,...assets.sceneProps]){
  if(!a.id||!a.source||!a.runtimeStatus||!a.qualityTier) fail(`Asset metadata ${a.id||'<missing-id>'}`,'required metadata field missing');
  if(a.runtimeStatus!=='registered') fail(`Asset runtime status ${a.id}`,'catalogue entry is not registered');
  if(!exists(a.source) && a.source!=='src/sets') fail(`Asset source ${a.id}`,`missing source path ${a.source}`);
  if(a.assetType==='procedural-3d-environment' && a.marketplaceModelIncluded!==false) fail(`Asset provenance ${a.id}`,'unexpected marketplace asset flag');
}
if(!errors.some(e=>e.startsWith('Asset metadata')||e.startsWith('Asset source')||e.startsWith('Asset runtime status')||e.startsWith('Asset provenance'))) pass('Asset source/provenance metadata','all catalogue assets point to existing source paths; no paid marketplace asset is bundled');
const actualPalettes=lib.palettes;
for(const env of presets.environments){
  if(!env.defaultMark||!env.supportedPalettes?.includes(env.defaultPalette)) fail(`Environment preset ${env.id}`,'default mark and supported default palette are required');
  for(const p of env.supportedPalettes||[]) if(!actualPalettes.includes(p)) fail(`Environment preset palette ${env.id}`,`unknown palette ${p}`);
  if(env.renderMode!=='procedural-3d') fail(`Environment render mode ${env.id}`,'expected procedural-3d');
  if(env.reviewRequired!==true) fail(`Environment review policy ${env.id}`,'visual human review must remain required');
}
if(!errors.some(e=>e.startsWith('Environment preset'))) pass('Environment preset integrity','all presets include a registered default palette, named mark, 3D mode and human review gate');
const char=assets.characterSystem||{};
for(const p of [char.castSource,char.rigSource,char.runtimeRenderer,...(char.animationSources||[])]) if(!p||!exists(p)) fail('Character/animation asset sources',`missing source path ${p}`);
if(!errors.some(e=>e.startsWith('Character/animation asset sources'))) pass('Character and animation source links','cast, rig, renderer and animation code paths exist');
const summary={tool:'ODDCHASER Asset Catalog QC',version:assets.version,checkedAt:new Date().toISOString(),summary:{passed:checks.filter(c=>c.pass).length,failed:checks.filter(c=>!c.pass).length,status:errors.length?'FAIL':'PASS'},checks,errors};
fs.mkdirSync(path.join(ROOT,'out'),{recursive:true});
fs.writeFileSync(path.join(ROOT,'out/asset-catalog-qc.json'),JSON.stringify(summary,null,2)+'\n');
console.log(`ASSET CATALOG QC — ${summary.summary.status} | ${summary.summary.passed} passed | ${summary.summary.failed} failed`);
for(const c of checks) console.log(`${c.pass?'PASS':'FAIL'} ${c.name}${c.detail?` — ${c.detail}`:''}`);
process.exit(errors.length?1:0);
