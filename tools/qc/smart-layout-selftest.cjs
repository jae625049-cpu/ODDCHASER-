#!/usr/bin/env node
// Runtime tests for the TypeScript Smart Layout Engine without requiring a browser.
const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const sourcePath = path.resolve(__dirname, '../../src/episode/smart-layout.ts');
const source = fs.readFileSync(sourcePath, 'utf8');
const js = ts.transpileModule(source, {
  fileName: sourcePath,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  reportDiagnostics: true,
});
const fatal = (js.diagnostics || []).filter(d => d.category === ts.DiagnosticCategory.Error);
if (fatal.length) throw new Error(fatal.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n'));
const sandbox = { exports: {}, require };
new Function('exports', 'require', js.outputText)(sandbox.exports, sandbox.require);
const { solveOverlayLayout, projectBubbleObstacle, solveActorAnchoredPlacement } = sandbox.exports;
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const inside = r => r.left >= 64 && r.top >= 64 && r.right <= 1856 && r.bottom <= 1016;

// 1. Keep the authored preference if it is safe.
let p = solveOverlayLayout([{ type: 'stat', value: '$12', pos: 'bottom-left' }])[0];
assert(p.anchor === 'bl', `expected preferred bottom-left, got ${p.anchor}`);
assert(inside(p.rect), 'preferred placement escaped the safe frame');

// 2. Move a stat away from a subject occupying its preferred corner.
p = solveOverlayLayout([{ type: 'stat', value: '$612M', pos: 'bottom-right' }], [
  { id: 'hero', visible: true, bounds: { left: 1320, top: 560, right: 1840, bottom: 1000 } },
])[0];
assert(p.anchor !== 'br', 'stat stayed over the subject despite a clear alternative');
assert(!p.overlapsSubject, 'solver selected a subject-overlapping alternative');

// 3. Separate simultaneous overlay cards.
const pair = solveOverlayLayout([
  { type: 'stat', value: '$600M', pos: 'bottom-right' },
  { type: 'label', text: 'TRANSFER CONFIRMED', corner: 'br' },
]);
const overlap = Math.max(0, Math.min(pair[0].rect.right, pair[1].rect.right) - Math.max(pair[0].rect.left, pair[1].rect.left)) *
  Math.max(0, Math.min(pair[0].rect.bottom, pair[1].rect.bottom) - Math.max(pair[0].rect.top, pair[1].rect.top));
assert(overlap === 0, `simultaneous overlays overlap by ${overlap} px²`);

// 4. Long labels remain inside safe margins.
p = solveOverlayLayout([{ type: 'label', text: 'A VERY LONG BREAKING NEWS HEADLINE THAT MUST NEVER ESCAPE THE SAFE FRAME', corner: 'tr' }])[0];
assert(inside(p.rect), 'long label placement escaped the safe frame');

// 5. Two placements must be deterministic for identical inputs.
const input = [{ type: 'stat', value: '$1,000,000,000', pos: 'bottom-left' }, { type: 'stopwatch', from: '11:17 PM', corner: 'tr' }];
const a = solveOverlayLayout(input), b = solveOverlayLayout(input);
assert(JSON.stringify(a) === JSON.stringify(b), 'solver is not deterministic');


// 6. Prefer a placement that keeps the face clear, even when the body occupies most of the frame.
p = solveOverlayLayout([{ type: 'stat', value: '$612M', pos: 'top-right' }], [
  { id: 'speaker', visible: true,
    bounds: { left: 900, top: 120, right: 1810, bottom: 1000 },
    faceBounds: { left: 1420, top: 130, right: 1650, bottom: 390 } },
])[0];
assert(!p.overlapsFace, 'solver placed a stat over the speaker face');

// 7. Respect safe-frame edges when a candidate is shifted around an actor.
p = solveOverlayLayout([{ type: 'news', headline: 'BREAKING: MAJOR TRANSFER CONFIRMED', ticker: 'LIVE UPDATE' }], [
  { id: 'hero', visible: true, bounds: { left: 0, top: 620, right: 940, bottom: 1080 } },
])[0];
assert(inside(p.rect), 'news placement escaped the safe frame');


// 8. Reserve speech-bubble space so a stat will not cover dialogue.
const bubble = projectBubbleObstacle('bubble-hero', { x: 1650, y: 400, visible: true }, 'I CANNOT BELIEVE THIS HAPPENED');
p = solveOverlayLayout([{ type: 'stat', value: '$612M', pos: 'right' }], [bubble])[0];
assert(!p.overlapsSubject, 'stat was placed on top of a speech bubble reservation');


// 9. Financial callouts reserve the true max-width used by the renderer, including changing digits.
p = solveOverlayLayout([{ type: 'stat', value: '$612,000,000.00', pos: 'bottom-right' }])[0];
assert(p.rect.right - p.rect.left >= 780, 'stat layout did not reserve the renderer max-width');

// 10. Bubble obstacle sizing stays inside the safe frame for very long dialogue.
const longBubble = projectBubbleObstacle('bubble-long', { x: 1800, y: 80, visible: true }, 'A LONG LINE OF DIALOGUE '.repeat(12), 100, 1920, 1080, 'speech', 30, 560);
assert(inside(longBubble.bounds), 'long speech bubble reservation escaped the safe frame');
assert(longBubble.bounds.bottom - longBubble.bounds.top <= 360, 'long speech bubble exceeded its supported height');


// 11. Keep the financial callout container explicitly wide; otherwise CSS shrink-to-fit wraps
// each digit vertically when right-anchored near the frame edge.
const statSource = fs.readFileSync(path.resolve(__dirname, '../../src/overlays/Stat.tsx'), 'utf8');
assert(/position:\s*'absolute',\s*left:\s*x,\s*top:\s*y,\s*width:\s*maxWidth/.test(statSource), 'StatCallout must reserve the solver-selected horizontal width');
assert(/align === 'right'\s*\?\s*'right center'/.test(statSource), 'right-aligned StatCallout must scale from the right edge');


// 12. Dense face occupancy should make the solver shrink and move, never escape the safe frame.
p = solveOverlayLayout([{ type: 'title', big: 'THE FINAL TRANSFER', small: 'ONE DECISION CHANGES EVERYTHING' }], [
  { id: 'hero', visible: true, bounds: { left: 300, top: 100, right: 1620, bottom: 1000 }, faceBounds: { left: 650, top: 100, right: 1270, bottom: 640 } },
]);
assert(inside(p[0].rect), 'grid title placement escaped safe frame');
assert(p[0].scale > 0 && p[0].scale <= 1, 'grid title scale is outside (0,1]');
assert(!p[0].overlapsFace, 'grid title still covers the face despite alternate lanes/scales');

// 13. Several concurrent overlays receive non-overlapping screen-space placements.
const dense = solveOverlayLayout([
  { type: 'stat', value: '$600,000,000', label: 'PERMANENT FUND', pos: 'bottom-left' },
  { type: 'stopwatch', from: '11:17 PM', corner: 'tr' },
  { type: 'label', text: 'TRANSFER CONFIRMED', corner: 'tl' },
  { type: 'counter', text: '10 • 9 • 8' },
], [
  { id: 'a', visible: true, bounds: { left: 0, top: 260, right: 520, bottom: 1080 }, faceBounds: { left: 100, top: 260, right: 400, bottom: 620 } },
  { id: 'b', visible: true, bounds: { left: 1380, top: 180, right: 1920, bottom: 1080 }, faceBounds: { left: 1510, top: 180, right: 1850, bottom: 520 } },
]);
for (const q of dense) assert(inside(q.rect), 'dense overlay escaped safe frame');
for (let i=0;i<dense.length;i++) for(let j=i+1;j<dense.length;j++) {
 const ix=Math.max(0,Math.min(dense[i].rect.right,dense[j].rect.right)-Math.max(dense[i].rect.left,dense[j].rect.left));
 const iy=Math.max(0,Math.min(dense[i].rect.bottom,dense[j].rect.bottom)-Math.max(dense[i].rect.top,dense[j].rect.top));
 assert(ix*iy===0, `dense overlays ${i}/${j} overlap by ${ix*iy} px²`);
}

// 14. Actor-owned financial graphics follow the live head anchor and clear the owner's silhouette.
const maya = { id:'maya', visible:true,
  bounds:{left:780,top:460,right:1140,bottom:1000},
  faceBounds:{left:870,top:460,right:1050,bottom:610} };
const headCard = solveActorAnchoredPlacement({x:960,y:500,visible:true},360,220,[maya],1920,1080,64,44,'maya');
assert(inside(headCard.rect), 'head-anchored stat escaped the safe frame');
assert(!headCard.overlapsFace && !headCard.overlapsSubject, 'head-anchored stat overlaps the owner face/body when a clear above-head position exists');
assert(headCard.rect.bottom <= maya.bounds.top, 'above-head stat does not clear the owner bounds');

const mayaLower = { ...maya, bounds:{...maya.bounds,top:660,bottom:1080}, faceBounds:{...maya.faceBounds,top:660,bottom:810} };
const headCardLower = solveActorAnchoredPlacement({x:960,y:700,visible:true},360,220,[mayaLower],1920,1080,64,44,'maya');
assert(headCardLower.y - headCard.y === 200, 'head-anchored stat did not follow the live vertical head position');

// 15. When the space above the owner is unavailable, use a face-safe alternate lane.
const crowdedActors = [
  { id:'maya', visible:true, bounds:{left:500,top:100,right:1400,bottom:1080}, faceBounds:{left:780,top:100,right:1120,bottom:430} },
  { id:'customer', visible:true, bounds:{left:0,top:500,right:500,bottom:1080}, faceBounds:{left:80,top:500,right:360,bottom:820} },
];
const crowdCard = solveActorAnchoredPlacement({x:950,y:300,visible:true},360,220,crowdedActors,1920,1080,64,44,'maya');
assert(inside(crowdCard.rect), 'crowded actor-owned stat escaped the safe frame');
assert(!crowdCard.overlapsFace, 'crowded actor-owned stat covered a face');

console.log('SMART LAYOUT SELFTEST: 15/15 passed');
