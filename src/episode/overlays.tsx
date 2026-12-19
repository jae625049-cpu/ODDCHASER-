// Dispatches episode overlay specs (labels, titles, stats, bubbles…) onto overlay components.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Flash } from '../overlays/Energy';
import { StatCallout } from '../overlays/Stat';
import { TitleOverlay } from '../overlays/TitleOverlay';
import { Label } from '../overlays/Label';
import { Stopwatch } from '../overlays/Stopwatch';
import { Bubble } from '../overlays/Bubble';
import { NewsBar } from '../overlays/NewsBar';
import type { Overlay } from '../types';
import { solveOverlayLayout, type ActorObstacle, type LayoutPlacement } from './smart-layout';

export type ProjectedActor = { x: number; y: number; visible: boolean; scale: number; bounds?: { left: number; top: number; right: number; bottom: number }; faceBounds?: { left: number; top: number; right: number; bottom: number } };
export type Projector = ((actorId: string) => ProjectedActor | null) & { actors?: { id: string; visible: boolean; bounds?: { left: number; top: number; right: number; bottom: number }; faceBounds?: { left: number; top: number; right: number; bottom: number } }[] };

const fmt = (v: number, decimals = 0) => v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

export const OverlayLayer: React.FC<{ overlays: Overlay[]; t: number; dur: number; project: Projector }> = ({ overlays, t, dur, project }) => {
  const active = overlays.map((o, index) => ({ o, index, at: (o as { at?: number }).at ?? 0, until: (o as { until?: number }).until ?? dur }))
    .filter(x => t >= x.at && t <= x.until);
  const actors: ActorObstacle[] = [];
  // The caller's projector is keyed by actor id; gather declared actors from speech bubbles and
  // the shot's scene actor list through the project function's optional registry hook.
  const registry = (project as Projector & { actors?: { id: string; bounds?: {left:number;top:number;right:number;bottom:number}; faceBounds?: {left:number;top:number;right:number;bottom:number}; visible: boolean }[] }).actors || [];
  for (const actor of registry) if (actor.visible && actor.bounds) actors.push({ id: actor.id, visible: true, bounds: actor.bounds, faceBounds: actor.faceBounds });
  const layoutable = new Set(['stat','stopwatch','title','news','counter','label','caption','hudList']);
  const layoutIndexes = active.map((x,i) => layoutable.has(x.o.type) && !(x.o.type === 'stat' && Boolean(x.o.actor)) ? i : -1).filter(i => i >= 0);
  const planned = solveOverlayLayout(layoutIndexes.map(i => active[i].o as unknown as import('./smart-layout').LayoutOverlay), actors);
  const placementByIndex = new Map(layoutIndexes.map((i,j) => [i, planned[j]]));
  return <>
    {active.map((item, ai) => {
      const { o, at } = item;
      const placement = placementByIndex.get(ai) || { anchor:'tl', rect:{left:64,top:64,right:264,bottom:164},x:64,y:64,align:'left',corner:'tl',vertical:'top',score:0,overlapsSubject:false,overlapsFace:false,overlapsOverlay:false,scale:1 } as LayoutPlacement;
      const lt = t - at;
      switch (o.type) {
        case 'stat': {
          const num = typeof o.value === 'number' ? o.value : null;
          const big = (k: number) => (o.prefix ?? '') + (num !== null ? fmt(num * k, o.decimals ?? 0) : o.value) + (o.unit && o.unit.length <= 2 ? o.unit : '');
          const small = o.label || (o.unit && o.unit.length > 2) ? () => [o.unit && o.unit.length > 2 ? o.unit : '', o.label || ''].filter(Boolean).join(' · ').toUpperCase() : undefined;
          if (o.actor) {
            const target = project(o.actor);
            if (!target || !target.visible) return null;
            const width = Math.min(520, Math.max(340, target.scale * 1.9));
            const height = small ? 220 : 170;
            const safe = 64;
            const registry = project.actors || [];
            const owner = registry.find(a => a.id === o.actor);
            const ownerBounds = owner?.bounds;
            // Use the live projected head anchor for vertical placement on every frame.
            // The union bounds are only for collision avoidance; they must not pin the graphic
            // to the highest position the actor occupied in a different sample frame.
            const candidates = [
              { left: target.x - width / 2, top: target.y - height - 44, align: 'center' as const },
              ...(ownerBounds ? [
                { left: ownerBounds.left - width - 18, top: target.y - height / 2, align: 'right' as const },
                { left: ownerBounds.right + 18, top: target.y - height / 2, align: 'left' as const },
              ] : []),
              { left: safe, top: safe, align: 'left' as const },
              { left: 1920 - safe - width, top: safe, align: 'right' as const },
              { left: safe, top: 1080 - safe - height, align: 'left' as const },
              { left: 1920 - safe - width, top: 1080 - safe - height, align: 'right' as const },
            ];
            const obstacles = registry.filter(a => a.visible && a.bounds).map(a => a.bounds!);
            const faces = registry.filter(a => a.visible && a.faceBounds).map(a => a.faceBounds!);
            const rectFor = (c: typeof candidates[number]) => ({ left:c.left, top:c.top, right:c.left+width, bottom:c.top+height });
            const inFrame = (r: {left:number;top:number;right:number;bottom:number}) =>
              r.left >= safe && r.right <= 1920-safe && r.top >= safe && r.bottom <= 1080-safe;
            const overlaps = (r: {left:number;top:number;right:number;bottom:number}, b: {left:number;top:number;right:number;bottom:number}) =>
              !(r.right <= b.left || r.left >= b.right || r.bottom <= b.top || r.top >= b.bottom);
            const clear = candidates.find(c => {
              const r = rectFor(c);
              return inFrame(r) && !obstacles.some(o => overlaps(r,o));
            });
            // If the shot is crowded, never cover a face. Choose the safe-frame candidate
            // with the smallest body overlap instead of dropping the required graphic.
            const leastObstructed = clear || candidates
              .filter(c => {
                const r = rectFor(c);
                return inFrame(r) && !faces.some(o => overlaps(r,o));
              })
              .map(c => ({ c, score: obstacles.reduce((sum,o) => {
                const r = rectFor(c);
                const w = Math.max(0, Math.min(r.right,o.right)-Math.max(r.left,o.left));
                const h = Math.max(0, Math.min(r.bottom,o.bottom)-Math.max(r.top,o.top));
                return sum + w*h;
              },0) }))
              .sort((a,b) => a.score-b.score)[0]?.c;
            const chosen = leastObstructed || {
              left: safe, top: safe, align: 'left' as const,
            };
            const x = chosen.align === 'left' ? chosen.left : chosen.align === 'right' ? chosen.left + width : chosen.left + width / 2;
            return <StatCallout key={item.index} t={lt} big={big} small={small} x={x} y={chosen.top} align={chosen.align} size={104} maxWidth={width} />;
          }
          return <StatCallout key={item.index} t={lt} big={big} small={small} x={placement.x} y={placement.y} align={placement.align} size={150 * placement.scale} maxWidth={placement.rect.right - placement.rect.left} />;
        }
        case 'flash':
          return <Flash key={item.index} t={t} at={at} color={o.color} />;
        case 'caption':
          return <CaptionOverlay key={item.index} text={o.text} placement={placement} t={lt} />;
        default:
          return <OverlayExt key={item.index} o={o} t={lt} project={project} placement={placement} />;
      }
    })}
  </>;
};

const CaptionOverlay: React.FC<{ text: string; placement: LayoutPlacement; t: number }> = ({ text, placement, t }) => {
  const size = Math.min(46, 1500 / Math.max(1, Array.from(text).length * 0.62));
  return <AbsoluteFill style={{ pointerEvents: 'none' }}><div style={{ position: 'absolute', left: placement.x, top: placement.y, width: placement.rect.right-placement.rect.left, transform: `translateX(${placement.align === 'right' ? '-100%' : placement.align === 'left' ? '0' : '-50%'})`, textAlign: 'center', fontFamily: 'Arial, sans-serif', fontWeight: 700, fontSize: size * placement.scale, lineHeight: 1.15, color: '#fff', overflowWrap: 'anywhere', textShadow: '0 3px 8px rgba(0,0,0,0.8)', opacity: Math.min(1, t / 0.15) }}>{text}</div></AbsoluteFill>;
};

// Title / label / stopwatch / bubble overlays live in src/overlays.
const OverlayExt: React.FC<{ o: Overlay; t: number; project: Projector; placement: LayoutPlacement }> = ({ o, t, project, placement }) => {
  const dur = (o as { until?: number; at?: number }).until !== undefined ? (o as { until: number }).until - ((o as { at?: number }).at ?? 0) : undefined;
  switch (o.type) {
    case 'title':
      return <TitleOverlay t={t} big={o.big} small={o.small} dur={dur} pos={placement.y} x={placement.x} align={placement.align} size={150 * placement.scale} maxWidth={placement.rect.right-placement.rect.left} />;
    case 'label':
      return <Label t={t} text={o.text} corner={placement.corner} mode={o.mode} dur={dur} maxWidth={placement.rect.right-placement.rect.left} x={placement.x} y={placement.y} align={placement.align} size={46 * placement.scale} />;
    case 'stopwatch':
      return <Stopwatch t={t} from={o.from || '0.00 s'} to={o.to} corner={placement.corner} switchAt={(o as { switchAt?: number }).switchAt} dur={dur} persist={(o as { persist?: boolean }).persist} x={placement.x} y={placement.y} align={placement.align} size={112 * placement.scale} maxWidth={placement.rect.right-placement.rect.left} />;
    case 'counter':
      return <CounterOverlay t={t} text={o.text} placement={placement} />;
    case 'hudList':
      return <HudListOverlay t={t} items={o.items} placement={placement} checked={o.checked} />;
    case 'news':
      return <NewsBar t={t} headline={o.headline} ticker={o.ticker} tag={(o as { tag?: string }).tag} dur={dur} vertical={placement.vertical} left={placement.rect.left} top={placement.y} maxWidth={(placement.rect.right-placement.rect.left)/placement.scale} scale={placement.scale} />;
    case 'bubble':
    case 'thought': {
      const p = project(o.actor);
      if (!p || !p.visible) return null;
      return <Bubble t={t} text={o.text} x={p.x} y={p.y} kind={o.type === 'thought' ? 'thought' : 'speech'} gap={Math.max(30, 0.12 * p.scale)} dur={dur} />;
    }
    default:
      return null;
  }
};

const CounterOverlay: React.FC<{ t: number; text: string; placement: LayoutPlacement }> = ({ t, text, placement }) => {
  const size = Math.min(92, 1000 / Math.max(1, Array.from(text).length * 0.62));
  return <AbsoluteFill style={{ pointerEvents: 'none' }}><div style={{position:'absolute',left:placement.x,top:placement.y,transform:`translateX(${placement.align === 'right' ? '-100%' : placement.align === 'left' ? '0' : '-50%'}) scale(${placement.scale})`,transformOrigin:placement.align === 'right'?'right top':placement.align === 'left'?'left top':'center top',fontFamily:'Arial, sans-serif',fontWeight:900,fontSize:size,letterSpacing:'0.06em',color:'#fff3cc',textShadow:'0 4px 16px rgba(0,0,0,.85)',whiteSpace:'nowrap',opacity:Math.min(1,t/.16)}}>{text}</div></AbsoluteFill>;
};

const HudListOverlay: React.FC<{ t: number; items: string[]; placement: LayoutPlacement; checked?: number }> = ({ t, items, placement, checked = -1 }) => {
  const right = placement.align === 'right';
  const bottom = placement.vertical === 'bottom';
  return <AbsoluteFill style={{ pointerEvents: 'none' }}><div style={{position:'absolute',left:placement.x,top:placement.y,transform:`translateX(${right?'-100%':placement.align==='center'?'-50%':'0'}) scale(${placement.scale})`,transformOrigin:right?'right top':placement.align==='left'?'left top':'center top',minWidth:300,width:(placement.rect.right-placement.rect.left)/placement.scale,maxWidth:(placement.rect.right-placement.rect.left)/placement.scale,padding:'22px 26px',borderRadius:18,background:'rgba(8,12,28,.82)',border:'1px solid rgba(255,215,130,.45)',color:'#fff6e4',fontFamily:'Arial, sans-serif',fontSize:30,lineHeight:1.35,boxShadow:'0 8px 26px rgba(0,0,0,.4)',opacity:Math.min(1,t/.18)}}>{items.map((item,i)=><div key={i} style={{display:'flex',gap:14,alignItems:'center',color:i===checked?'#ffd56b':'#fff6e4'}}><span>{i===checked?'✓':'•'}</span><span style={{ flex:1, minWidth:0, overflowWrap:'anywhere', wordBreak:'break-word' }}>{item}</span></div>)}</div></AbsoluteFill>;
};
