#!/usr/bin/env node
// Optional Claude vision review. Requires ANTHROPIC_API_KEY; never uploads without explicit invocation.
import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const reportPath=process.argv[2];
if(!reportPath){console.error('Usage: ANTHROPIC_API_KEY=... node tools/ai/claude-review.mjs <technical-review.json>');process.exit(2);}
if(!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not set. No upload was performed.');
const report=JSON.parse(fs.readFileSync(path.resolve(reportPath),'utf8'));
const blocks=[{type:'text',text:`Review these sampled frames from an ODDCHASER animation. Return ONLY valid JSON with schema {"overall":"PASS|NEEDS_REVISION","issues":[{"severity":"critical|major|minor","timeSeconds":0,"category":"composition|continuity|environment|character|lighting|editing|other","observation":"...","recommendedFix":"...","requiresHumanApproval":true}],"strengths":["..."],"coverageLimitations":["..."]}. Do not claim to inspect unsampled frames or audio. Be specific and conservative. Technical metadata: ${JSON.stringify(report.media)}. Heuristic findings: ${JSON.stringify(report.findings)}.`}];
for(const f of report.sampleFrames.slice(0,8)){const p=path.resolve(ROOT,f.file);if(!fs.existsSync(p))continue;blocks.push({type:'text',text:`Frame at ${f.timeSeconds}s`},{type:'image',source:{type:'base64',media_type:'image/jpeg',data:fs.readFileSync(p).toString('base64')}});}
const response=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':process.env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:process.env.ANTHROPIC_MODEL||'claude-sonnet-4-20250514',max_tokens:3500,messages:[{role:'user',content:blocks}]})});
if(!response.ok)throw new Error(`Anthropic API ${response.status}: ${await response.text()}`);
const data=await response.json();const text=data.content?.filter(x=>x.type==='text').map(x=>x.text).join('\n')||'';
const clean=text.replace(/^```(?:json)?\s*/,'').replace(/\s*```$/,'');let review;try{review=JSON.parse(clean)}catch{throw new Error(`Claude response was not valid JSON. Raw response saved for inspection.`)}
const out=path.join(path.dirname(path.resolve(reportPath)),'claude-visual-review.json');fs.writeFileSync(out,JSON.stringify({createdAt:new Date().toISOString(),model:process.env.ANTHROPIC_MODEL||'claude-sonnet-4-20250514',review,raw:text},null,2));console.log(out);
