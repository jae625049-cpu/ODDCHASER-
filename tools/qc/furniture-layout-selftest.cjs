#!/usr/bin/env node
// Static support-anchor verification for every seated/lying actor in the episode.
// Checks the same furniture registry/marks used by resolveActor: seat footprint, height, kind,
// no movement path while supported, and a collision-free transformed stand-up exit.
const fs = require('fs');
const path = require('path');
let ts;
try { ts = require('typescript'); }
catch { ts = require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript'); }
const root = process.cwd();
const registryFile = path.join(root,'src/sets/episodeLocations.tsx');
const episodeFile = path.join(root,'tests/fixtures/engine-validation/episode.json');
const registryText = fs.readFileSync(registryFile,'utf8');
const source = ts.createSourceFile(registryFile,registryText,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
let registryNode;
function visit(node) {
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'EPISODE_LOCATION_SETS') registryNode = node.initializer;
  ts.forEachChild(node,visit);
}
visit(source);
const fail = [];
const keyName = n => !n ? null : ts.isIdentifier(n) || ts.isStringLiteral(n) ? n.text : null;
function value(node) {
  if (!node) return undefined;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand)) return -Number(node.operand.text);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(value);
  if (ts.isObjectLiteralExpression(node)) {
    const out={};
    for (const prop of node.properties) if (ts.isPropertyAssignment(prop)) {
      const key=keyName(prop.name); if (key) out[key]=value(prop.initializer);
    }
    return out;
  }
  return undefined;
}
const sets=value(registryNode) || {};
const episode=JSON.parse(fs.readFileSync(episodeFile,'utf8'));
const timingFile=path.join(root,'tests/fixtures/engine-validation/timing.json');
const timing=JSON.parse(fs.readFileSync(timingFile,'utf8'));
if (timing.shots.length !== episode.shots.length) throw new Error('episode/timing shot count mismatch during furniture QC');
const inside=(p,z,pad=0)=>Math.abs(p[0]-z.center[0])<=z.halfExtents[0]+pad && Math.abs(p[2]-z.center[2])<=z.halfExtents[2]+pad;
function resolvePos(p, set) {
  if (Array.isArray(p)) return p;
  if (typeof p !== 'string') return set.marks.center || [0,0,0];
  const [name, offset] = p.split('+');
  const base=set.marks[name.trim()];
  if (!base) return null;
  if (!offset) return base;
  const o=offset.split(',').map(Number);
  return [base[0]+(o[0]||0),base[1]+(o[1]||0),base[2]+(o[2]||0)];
}
function rotateExit(exit,yaw) {
  const r=yaw*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
  return [exit[0]*c+exit[2]*s,exit[1],-exit[0]*s+exit[2]*c];
}
let supportCount=0, sittingWithoutSupport=0, badExits=0, blockedActorAnchors=0, actorOverlaps=0;
// When a supported actor is followed by a standing/unsupported shot, require an authored
// stand-up interval at the end of the seated shot. This prevents a seated-to-standing teleport.
let missingStandUps=0;
for (let si=0;si<episode.shots.length-1;si++) {
  const current=episode.shots[si], next=episode.shots[si+1];
  for (const actor of current.actors||[]) {
    if (!actor.support) continue;
    const nextActor=(next.actors||[]).find(a=>a.id===actor.id);
    if (nextActor && !nextActor.support && actor.support.releaseAt===undefined) {
      missingStandUps++;
      fail.push(`shot ${si+1} ${actor.id}: seated-to-standing transition in shot ${si+2} has no explicit releaseAt stand-up animation`);
    }
  }
}
for (let si=0;si<episode.shots.length;si++) {
  const shot=episode.shots[si]; if (shot.kind==='card') continue;
  const set=sets[shot.set];
  if (!set) continue;
  const resolvedActors=(shot.actors||[]).map(actor=>({actor,pos:resolvePos(actor.pos,set)}));
  for (let ai=0;ai<resolvedActors.length;ai++) for(let bi=ai+1;bi<resolvedActors.length;bi++) {
    const A=resolvedActors[ai], B=resolvedActors[bi];
    if (!A.pos || !B.pos || A.actor.contact || B.actor.contact) continue;
    const d=Math.hypot(A.pos[0]-B.pos[0],A.pos[2]-B.pos[2]);
    const heightA=1, heightB=1;
    if (d < 0.42*Math.min(heightA,heightB)+0.05 && Math.abs(A.pos[1]-B.pos[1])<0.6) {
      actorOverlaps++;
      fail.push(`shot ${si+1}: actors ${A.actor.id}/${B.actor.id} have colliding authored roots (${d.toFixed(3)} m) without contact=true`);
    }
  }
  for (const actor of shot.actors||[]) {
    const poses=[actor.pose,...(actor.poses||[]).map(k=>k.pose)].filter(x=>typeof x==='string');
    const requiresSupport=poses.some(x=>['sit','sitThink','sitSlump','sleep'].includes(x));
    if (requiresSupport&&!actor.support) { sittingWithoutSupport++; fail.push(`shot ${si+1} ${actor.id}: seated/lying pose without support`); }
    const actorPos=resolvePos(actor.pos,set);
    if (actorPos) {
      for (const [zoneId,zone] of Object.entries(set.furniture||{})) {
        if (!['chair','sofa','aircraft-seat','bed','table'].includes(zone.kind)) continue;
        if (actor.support?.furnitureId===zoneId) continue;
        const padding=zone.kind==='table'?0.04:0.08;
        if (inside(actorPos,zone,padding)) {
          blockedActorAnchors++;
          fail.push(`shot ${si+1} ${actor.id}: actor anchor intersects ${zone.kind} furniture footprint ${zoneId}`);
        }
      }
    }
    if (!actor.support) continue;
    supportCount++;
    if (actor.support.releaseAt !== undefined) {
      const shotDuration=Number(timing.shots[si]?.dur);
      const standDuration=Number(actor.support.releaseDuration ?? 0.85);
      if (!Number.isFinite(shotDuration) || actor.support.releaseAt + standDuration > shotDuration + 1e-6) {
        fail.push(`shot ${si+1} ${actor.id}: stand-up transition (${actor.support.releaseAt}+${standDuration}s) exceeds shot duration ${shotDuration}s`);
      }
    }
    const zone=set.furniture?.[actor.support.furnitureId];
    if (!zone || zone.kind==='table') { fail.push(`shot ${si+1} ${actor.id}: missing/non-sittable furniture ${actor.support.furnitureId}`); continue; }
    if (actor.support.kind && actor.support.kind!==zone.kind) fail.push(`shot ${si+1} ${actor.id}: support kind ${actor.support.kind} != registry ${zone.kind}`);
    if (actor.support.seatHeight!==undefined && zone.seatHeight!==undefined && Math.abs(actor.support.seatHeight-zone.seatHeight)>0.025) fail.push(`shot ${si+1} ${actor.id}: seat height mismatch ${actor.support.seatHeight} vs ${zone.seatHeight}`);
    if (actor.path?.length) fail.push(`shot ${si+1} ${actor.id}: path attached to a supported actor`);
    const pos=resolvePos(actor.pos,set);
    if (!pos) { fail.push(`shot ${si+1} ${actor.id}: unresolved position ${actor.pos}`); continue; }
    if (!inside(pos,zone,0.015)) fail.push(`shot ${si+1} ${actor.id}: root [${pos.join(',')}] outside ${actor.support.furnitureId} seat footprint`);
    const exit=actor.support.exit||zone.exit;
    if (exit) {
      const delta=rotateExit(exit,actor.rot||0);
      const exitPos=[pos[0]+delta[0],pos[1]+delta[1],pos[2]+delta[2]];
      if (inside(exitPos,zone,0.06)) { badExits++; fail.push(`shot ${si+1} ${actor.id}: stand-up exit remains inside ${actor.support.furnitureId}`); }
      for (const [otherId,other] of Object.entries(set.furniture||{})) {
        if (otherId===actor.support.furnitureId) continue;
        const pad=other.kind==='table'?0.04:0.06;
        if (inside(exitPos,other,pad)) { badExits++; fail.push(`shot ${si+1} ${actor.id}: stand-up exit intersects ${otherId}`); }
      }
    }
  }
}
// Verify visible mesh tops agree with metadata, so a valid anchor registry cannot mask an
// incorrectly modeled seat or mattress surface.
const setSource = fs.readFileSync(registryFile,'utf8');
const kitSource = fs.readFileSync(path.join(root,'src/sets/kit.tsx'),'utf8');
function assertMeshTop(label, positionY, sizeY, expected) {
  const top = positionY + sizeY / 2;
  if (Math.abs(top - expected) > 0.005) fail.push(`${label}: rendered mesh top ${top.toFixed(3)} m does not match registered seat ${expected.toFixed(3)} m`);
}
if (!setSource.includes('<Box p={[1.5, 0.51, 2.30]} s={[2.48, 0.14, 0.68]}')) fail.push('apartment sofa seat mesh geometry changed without updating this validator');
else assertMeshTop('apartment sofa mesh',0.51,0.14,sets.apartmentNight.furniture.sofa.seatHeight);
if (!setSource.includes('<Box p={[0, 0.51, 2.30]} s={[4.25, 0.14, 0.92]}')) fail.push('penthouse sofa seat mesh geometry changed without updating this validator');
else assertMeshTop('penthouse sofa mesh',0.51,0.14,sets.penthouse.furniture.sectionalSofa.seatHeight);
if (!setSource.includes('<Box p={[0, 0.55, 0.12]} s={[1.02, 0.14, 1.02]}')) fail.push('aircraft seat pan geometry changed without updating this validator');
else assertMeshTop('aircraft seat mesh',0.55,0.14,sets.privateJet.furniture.seatLeft.seatHeight);
if (!kitSource.includes('<Box p={[0, 0.475, 0]} s={[0.46, 0.05, 0.44]}')) fail.push('chair seat mesh geometry changed without updating this validator');
else assertMeshTop('restaurant chair mesh',0.475,0.05,sets.neighborhoodRestaurant.furniture.dinerChairNorth.seatHeight);
if (!setSource.includes('<Box p={[0, 0.43, 0]} s={[0.98, 0.18, 1.9]}')) fail.push('hospital mattress mesh geometry changed without updating this validator');
else assertMeshTop('hospital mattress mesh',0.43,0.18,sets.hospitalCorridor.furniture.bedB.seatHeight);

console.log(`FURNITURE LAYOUT SELFTEST — ${fail.length?'FAIL':'PASS'} | ${supportCount} support anchors | ${sittingWithoutSupport} unanchored seated poses | ${badExits} blocked exits | ${blockedActorAnchors} actor/furniture anchor collisions | ${actorOverlaps} actor/actor root overlaps | ${missingStandUps} missing stand-up transitions | 5 mesh/metadata height checks`);
if (fail.length) { for (const f of fail) console.error(`ERROR: ${f}`); process.exit(1); }
