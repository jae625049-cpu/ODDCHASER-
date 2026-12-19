/**
 * ODDCHASER Smart Layout Engine
 *
 * A deterministic, render-time scene-aware layout solver for 2D overlays.
 * It is deliberately local/offline: no per-frame LLM/API calls and no stochastic
 * decisions. It scores candidate placements against projected subject bounds,
 * other active overlays, frame-safe margins and each overlay's preferred anchor.
 *
 * This is an assistive layout solver, not a replacement for browser pixel-QC or
 * human art direction. Text metrics are conservative estimates; the final QC
 * pass must still inspect rendered frames.
 */

export type Rect = { left: number; top: number; right: number; bottom: number };
export type ActorObstacle = { id: string; bounds: Rect; faceBounds?: Rect; visible: boolean };
export type LayoutOverlay = {
  type: string;
  text?: string;
  big?: string;
  small?: string;
  headline?: string;
  ticker?: string;
  items?: string[];
  value?: string | number;
  label?: string;
  from?: string;
  to?: string;
  unit?: string;
  pos?: string;
  corner?: string;
  at?: number;
  until?: number;
};
export type LayoutPlacement = {
  anchor: 'tl' | 'tr' | 'bl' | 'br' | 'top-center' | 'bottom-center' | 'center' | 'custom';
  rect: Rect;
  x: number;
  y: number;
  align: 'left' | 'center' | 'right';
  corner: 'tl' | 'tr' | 'bl' | 'br';
  vertical: 'top' | 'bottom';
  score: number;
  scale: number;
  overlapsSubject: boolean;
  overlapsFace: boolean;
  overlapsOverlay: boolean;
};

const W = 1920;
const H = 1080;
const SAFE = 64;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const area = (r: Rect) => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
const overlapArea = (a: Rect, b: Rect) => {
  const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return w * h;
};
const textLength = (s: unknown) => Array.from(String(s ?? '')).length;
const estimateWidth = (text: string, font: number, max: number) => clamp(textLength(text) * font * 0.62 + 44, 180, max);

function textFor(o: LayoutOverlay) {
  return [o.text, o.big, o.small, o.headline, o.ticker, o.value, o.label, o.from, o.to, o.unit]
    .filter(v => v !== undefined && v !== null).join(' ');
}

function dimensions(o: LayoutOverlay): { width: number; height: number } {
  const txt = textFor(o);
  switch (o.type) {
    case 'stat': {
      const value = String(o.value ?? '');
      const label = [o.unit, o.label].filter(Boolean).join(' ');
      // StatCallout renders inside a 760 px max-width box. Reserve that full width rather
      // than estimating only the current glyph run, because count-up digits can change width.
      return { width: 780, height: label ? 240 : 170 };
    }
    case 'stopwatch': return { width: 420, height: 260 }; // includes the actual 400 px value strip and safe padding
    case 'label': return { width: Math.min(1680, Math.max(280, estimateWidth(txt, 60, 1600))), height: 112 };
    case 'news': {
      const width = Math.min(1660, Math.max(680, estimateWidth(`${o.headline ?? ''} ${o.ticker ?? ''}`, 34, 1600)));
      const headlineChars = textLength(o.headline ?? '');
      const headlineLines = Math.max(1, Math.ceil(headlineChars * 34 * 0.64 / Math.max(320, width - 230)));
      const tickerHeight = o.ticker ? 46 : 0;
      return { width, height: Math.min(340, 78 + headlineLines * 48 + tickerHeight) };
    }
    case 'title': return { width: Math.min(1640, Math.max(560, estimateWidth(txt, 112, 1600))), height: 300 };
    case 'caption': return { width: Math.min(1640, Math.max(320, estimateWidth(txt, 46, 1600))), height: 92 };
    case 'counter': return { width: Math.min(1050, estimateWidth(txt, 92, 1020)), height: 140 };
    case 'hudList': return { width: Math.min(650, Math.max(320, estimateWidth((o.items || []).join('  '), 34, 620))), height: Math.min(520, 56 + (o.items || []).length * 58) };
    default: return { width: Math.min(900, estimateWidth(txt, 44, 880)), height: 110 };
  }
}

type Candidate = { anchor: LayoutPlacement['anchor']; rect: Rect; x: number; y: number; align: LayoutPlacement['align']; corner: LayoutPlacement['corner']; vertical: LayoutPlacement['vertical']; scale: number };
function candidates(o: LayoutOverlay, width: number, height: number): Candidate[] {
  const safe = SAFE;
  const preferred = o.type === 'stat'
    ? (o.pos === 'bottom-left' ? 'bl' : o.pos === 'bottom-right' ? 'br' : o.pos === 'left' ? 'tl' : o.pos === 'right' ? 'tr' : o.pos === 'center' ? 'center' : 'tl')
    : o.type === 'stopwatch' || o.type === 'label' ? (o.corner || (o.type === 'stopwatch' ? 'tr' : 'tl'))
    : o.type === 'news' || o.type === 'caption' ? 'bottom-center'
    : o.type === 'title' ? 'top-center'
    : o.type === 'hudList' ? 'tr'
    : o.type === 'counter' ? 'center' : null;
  const result: Candidate[] = [];
  const seen = new Set<string>();
  const scales = [1, 0.90, 0.80, 0.70, 0.60, 0.52];
  for (const scale of scales) {
    const w = Math.min(width * scale, W - safe * 2);
    const h = Math.min(height * scale, H - safe * 2);
    const maxLeft = W - safe - w;
    const maxTop = H - safe - h;
    const xs = [safe, Math.round((W - w) / 2), maxLeft];
    const ys = [safe, 150, 250, 350, 450, 550, 650, 750, 850, maxTop].map(y => clamp(y, safe, maxTop));
    const add = (left: number, top: number, align: Candidate['align']) => {
      left = clamp(left, safe, maxLeft); top = clamp(top, safe, maxTop);
      const key = [left,top,w,h,scale,align].join('|');
      if (seen.has(key)) return;
      seen.add(key);
      const rightSide = align === 'right';
      const centre = align === 'center';
      const atTop = top <= safe + 1;
      const atBottom = top >= maxTop - 1;
      const atLeft = left <= safe + 1;
      const atRight = left >= maxLeft - 1;
      let anchor: LayoutPlacement['anchor'] = 'custom';
      if (atTop && atLeft) anchor = 'tl';
      else if (atTop && atRight) anchor = 'tr';
      else if (atBottom && atLeft) anchor = 'bl';
      else if (atBottom && atRight) anchor = 'br';
      else if (atTop && centre) anchor = 'top-center';
      else if (atBottom && centre) anchor = 'bottom-center';
      else if (centre && Math.abs(top - (H-h)/2) < 1) anchor = 'center';
      const corner: Candidate['corner'] = atTop ? (atLeft ? 'tl' : atRight ? 'tr' : 'tl') : (atLeft ? 'bl' : atRight ? 'br' : 'bl');
      result.push({ anchor, rect:{left,top,right:left+w,bottom:top+h}, x: centre ? left+w/2 : rightSide ? left+w : left, y:top, align, corner, vertical: top < H/2 ? 'top':'bottom', scale });
    };
    // Preserve preferred corner/center first, then scan every safe edge and vertical lane.
    if (preferred === 'tl') add(safe,safe,'left');
    else if (preferred === 'tr') add(maxLeft,safe,'right');
    else if (preferred === 'bl') add(safe,maxTop,'left');
    else if (preferred === 'br') add(maxLeft,maxTop,'right');
    else if (preferred === 'center') add((W-w)/2,(H-h)/2,'center');
    else if (preferred === 'top-center') add((W-w)/2,safe,'center');
    else if (preferred === 'bottom-center') add((W-w)/2,maxTop,'center');
    // Full perimeter + intermediate rows. Three columns give the solver clean left, centre and
    // right lanes; repeated vertical lanes let it escape close-up faces without clipping text.
    for (const y of ys) {
      add(xs[0],y,'left');
      add(xs[1],y,'center');
      add(xs[2],y,'right');
    }
  }
  return result;
}

function preferredAnchor(o: LayoutOverlay): string | null {
  if (o.type === 'stat') return o.pos === 'bottom-left' ? 'bl' : o.pos === 'bottom-right' ? 'br' : o.pos === 'left' ? 'tl' : o.pos === 'right' ? 'tr' : o.pos === 'center' ? 'center' : 'tl';
  if (o.type === 'label') return o.corner || 'tl';
  if (o.type === 'stopwatch') return o.corner || 'tr';
  if (o.type === 'news' || o.type === 'caption') return 'bottom-center';
  if (o.type === 'title') return 'top-center';
  if (o.type === 'hudList') return 'tr';
  if (o.type === 'counter') return 'center';
  return null;
}

/** Place active overlays from highest visual priority to lowest. */
export function solveOverlayLayout(
  overlays: LayoutOverlay[],
  actors: ActorObstacle[] = [],
  frameWidth = W,
  frameHeight = H,
): LayoutPlacement[] {
  const scaleX = frameWidth / W, scaleY = frameHeight / H;
  const occupied: Rect[] = [];
  const subjectRects = actors.filter(a => a.visible).map(a => a.bounds);
  const priority: Record<string, number> = { stat: 10, stopwatch: 9, title: 8, news: 7, counter: 7, hudList: 7, label: 6, caption: 5 };
  const ordered = overlays.map((o, index) => ({ o, index })).sort((a,b) => (priority[b.o.type] || 1) - (priority[a.o.type] || 1));
  const result: (LayoutPlacement | undefined)[] = new Array(overlays.length);

  for (const {o,index} of ordered) {
    const {width,height} = dimensions(o);
    const opts = candidates(o, width, height);
    const preferred = preferredAnchor(o);
    let best: { c: Candidate; score: number; subject: boolean; face: boolean; overlay: boolean } | null = null;
    for (let order = 0; order < opts.length; order++) {
      const c = opts[order];
      const out = Math.max(0, SAFE-c.rect.left) + Math.max(0, SAFE-c.rect.top) + Math.max(0, c.rect.right-(frameWidth-SAFE)) + Math.max(0, c.rect.bottom-(frameHeight-SAFE));
      const subjectOverlap = subjectRects.reduce((sum,r) => sum + overlapArea(c.rect,r), 0);
      const faceOverlap = actors.filter(a=>a.visible && a.faceBounds).reduce((sum,a) => sum + overlapArea(c.rect,a.faceBounds!), 0);
      const overlayOverlap = occupied.reduce((sum,r) => sum + overlapArea(c.rect,r), 0);
      const subjectRatio = subjectOverlap / Math.max(1, area(c.rect));
      const overlayRatio = overlayOverlap / Math.max(1, area(c.rect));
      const faceRatio = faceOverlap / Math.max(1, area(c.rect));
      const isPreferred = c.anchor === preferred;
      const shrinkPenalty = (1 - c.scale) * 420;
      const score = out * 1000 + faceRatio * 1000000 + overlayRatio * 500000 + subjectRatio * 120000 + shrinkPenalty + (isPreferred ? 0 : 8 + order * 0.001);
      if (!best || score < best.score) best = {c,score,subject:subjectRatio > 0.015,face:faceRatio > 0.005,overlay:overlayRatio > 0.015};
    }
    if (!best) continue;
    occupied.push(best.c.rect);
    result[index] = {
      anchor: best.c.anchor,
      rect: { left: best.c.rect.left*scaleX, top: best.c.rect.top*scaleY, right: best.c.rect.right*scaleX, bottom: best.c.rect.bottom*scaleY },
      x: best.c.x*scaleX, y: best.c.y*scaleY,
      align: best.c.align, corner: best.c.corner, vertical: best.c.vertical,
      score: best.score, scale: best.c.scale, overlapsSubject: best.subject, overlapsFace: best.face, overlapsOverlay: best.overlay,
    };
  }
  return result.map((p,i) => p || ({ anchor:'tl', rect:{left:SAFE,top:SAFE,right:SAFE+200,bottom:SAFE+100},x:SAFE,y:SAFE,align:'left',corner:'tl',vertical:'top',score:Infinity,scale:1,overlapsSubject:false,overlapsFace:false,overlapsOverlay:false } as LayoutPlacement));
}

export type ActorAnchoredPlacement = {
  rect: Rect;
  x: number;
  y: number;
  align: 'left' | 'center' | 'right';
  overlapsSubject: boolean;
  overlapsFace: boolean;
  score: number;
};

/**
 * Shared actor-owned graphic placement used by both the renderer and scene audit.
 * It prefers a clear position above the live head anchor, then side/corner positions.
 * Faces are a hard exclusion whenever any face-safe candidate exists.
 */
export function solveActorAnchoredPlacement(
  point: { x: number; y: number; visible: boolean },
  width: number,
  height: number,
  actors: ActorObstacle[] = [],
  frameWidth = W,
  frameHeight = H,
  safe = SAFE,
  headGap = 44,
  ownerId?: string,
): ActorAnchoredPlacement {
  const owner = actors.find(a => a.id === ownerId && a.visible);
  const b = owner?.bounds;
  const candidates: { left:number; top:number; align:'left'|'center'|'right' }[] = [
    { left: point.x - width / 2, top: point.y - height - headGap, align:'center' },
    ...(b ? [
      { left: b.left - width - 18, top: point.y - height / 2, align:'right' as const },
      { left: b.right + 18, top: point.y - height / 2, align:'left' as const },
    ] : []),
    { left:safe, top:safe, align:'left' },
    { left:frameWidth-safe-width, top:safe, align:'right' },
    { left:safe, top:frameHeight-safe-height, align:'left' },
    { left:frameWidth-safe-width, top:frameHeight-safe-height, align:'right' },
  ];
  const visible = actors.filter(a => a.visible);
  const inFrame = (r: Rect) => r.left >= safe && r.top >= safe && r.right <= frameWidth-safe && r.bottom <= frameHeight-safe;
  const intersects = (a: Rect, b: Rect) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
  const overlapAreaOf = (a: Rect, b: Rect) => {
    const w = Math.max(0, Math.min(a.right,b.right)-Math.max(a.left,b.left));
    const h = Math.max(0, Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
    return w*h;
  };
  const scored = candidates.map(c => {
    const rect = { left:c.left, top:c.top, right:c.left+width, bottom:c.top+height };
    const bodyArea = visible.reduce((sum,a) => sum + overlapAreaOf(rect,a.bounds),0);
    const faceArea = visible.reduce((sum,a) => sum + (a.faceBounds ? overlapAreaOf(rect,a.faceBounds) : 0),0);
    return { c, rect, bodyArea, faceArea, score: faceArea * 100000 + bodyArea };
  }).filter(x => inFrame(x.rect));
  const clear = scored.find(x => x.bodyArea === 0 && x.faceArea === 0);
  const faceSafe = scored.filter(x => x.faceArea === 0).sort((a,b) => a.bodyArea-b.bodyArea || a.c.top-b.c.top || a.c.left-b.c.left)[0];
  const chosen = clear || faceSafe || scored.sort((a,b) => a.score-b.score || a.c.top-b.c.top || a.c.left-b.c.left)[0];
  const fallback = chosen || { c:{left:safe,top:safe,align:'left' as const}, rect:{left:safe,top:safe,right:safe+width,bottom:safe+height}, bodyArea:0, faceArea:0, score:Infinity };
  return {
    rect:fallback.rect,
    x:fallback.c.align === 'left' ? fallback.c.left : fallback.c.align === 'right' ? fallback.c.left+width : fallback.c.left+width/2,
    y:fallback.c.top,
    align:fallback.c.align,
    overlapsSubject:fallback.bodyArea > 0,
    overlapsFace:fallback.faceArea > 0,
    score:fallback.score,
  };
}

export function projectActorObstacle(actor: { id: string; head: {x:number;y:number;visible:boolean}; feet?: {x:number;y:number;visible:boolean}; hips?: {x:number;y:number;visible:boolean}; left?: {x:number;y:number;visible:boolean}; right?: {x:number;y:number;visible:boolean}; scale?: number }): ActorObstacle {
  const points = [actor.head, actor.feet, actor.hips, actor.left, actor.right].filter((p): p is NonNullable<typeof p> => !!p && p.visible);
  if (!points.length) return { id: actor.id, bounds: {left:0,top:0,right:0,bottom:0}, visible:false };
  const padX = Math.max(32, (actor.scale || 100) * 0.28);
  const padY = Math.max(28, (actor.scale || 100) * 0.10);
  const head = actor.head;
  const facePadX = Math.max(20, (actor.scale || 100) * 0.22);
  const facePadY = Math.max(24, (actor.scale || 100) * 0.30);
  return {
    id: actor.id,
    visible: true,
    bounds: {
      left: clamp(Math.min(...points.map(p=>p.x))-padX, 0, W),
      top: clamp(Math.min(...points.map(p=>p.y))-padY, 0, H),
      right: clamp(Math.max(...points.map(p=>p.x))+padX, 0, W),
      bottom: clamp(Math.max(...points.map(p=>p.y))+padY, 0, H),
    },
    faceBounds: head?.visible ? { left:clamp(head.x-facePadX,0,W), top:clamp(head.y-facePadY,0,H), right:clamp(head.x+facePadX,0,W), bottom:clamp(head.y+facePadY,0,H) } : undefined,
  };
}


/** Conservative screen-space exclusion box for a speech/thought bubble. */
export function projectBubbleObstacle(
  id: string,
  point: { x: number; y: number; visible: boolean },
  text: string,
  scale = 100,
  frameWidth = W,
  frameHeight = H,
  kind: 'speech' | 'thought' = 'speech',
  fontSize = 46,
  maxTextWidth = 560,
): ActorObstacle {
  if (!point.visible) return { id, bounds: { left:0, top:0, right:0, bottom:0 }, visible:false };
  const font = fontSize;
  const chars = textLength(text);
  const horizontalPadding = kind === 'thought' ? 92 : 72;
  const verticalPadding = kind === 'thought' ? 60 : 44;
  const estimatedTextWidth = Math.min(maxTextWidth, Math.max(138, chars * font * 0.56));
  const lines = Math.max(1, Math.ceil(chars * font * 0.56 / maxTextWidth));
  const width = Math.min(frameWidth - 2 * SAFE, Math.max(210, estimatedTextWidth + horizontalPadding));
  const height = Math.min(360, lines * font * 1.12 + verticalPadding);
  const sx = point.x > frameWidth * 0.55 ? -1 : 1;
  const below = point.y < 340;
  const gap = Math.max(30, 0.12 * scale);
  const rawEdgeX = point.x - sx * 70;
  const rawEdgeY = point.y + (below ? 1 : -1) * gap;
  const edgeX = clamp(rawEdgeX, SAFE, frameWidth - SAFE);
  const edgeY = clamp(rawEdgeY, SAFE, frameHeight - SAFE);
  const rawLeft = sx > 0 ? edgeX : edgeX - width;
  const rawTop = below ? edgeY : edgeY - height;
  const left = clamp(rawLeft, SAFE, frameWidth - SAFE - width);
  const top = clamp(rawTop, SAFE, frameHeight - SAFE - height);
  return { id, visible:true, bounds:{ left, top, right:left + width, bottom:top + height } };
}
