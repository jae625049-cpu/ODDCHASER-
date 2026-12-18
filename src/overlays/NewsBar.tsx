// Lower-third "viral video" bar over a 3D shot: a red tag ("TRENDING"), the headline in white caps
// on a dark band, and a gold ticker line under it (view counts, channel). Slides in from the left.
//
// Props
//   t         seconds since the bar appears (nothing for t < 0)
//   headline  the video title / headline
//   ticker    small line under it, e.g. "2,000,000 VIEWS · FILMED BY THEO"
//   tag       red tag text (default "TRENDING")
//   dur       seconds on screen; slides out over the last 0.3 s (omit = stays)
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, COND, easeIn, easeOut, seg } from '../cards/kit';

export const NewsBar: React.FC<{ t: number; headline: string; ticker?: string; tag?: string; dur?: number; vertical?: 'top' | 'bottom'; left?: number; top?: number; maxWidth?: number; scale?: number }> = ({ t, headline, ticker, tag = 'TRENDING', dur, vertical = 'bottom', left = 90, top, maxWidth = 1500, scale = 1 }) => {
  if (t < 0) return null;
  const outK = dur != null ? easeIn(seg(t, dur - 0.3, dur)) : 0;
  if (outK >= 1) return null;
  const inK = easeOut(seg(t, 0, 0.35));
  const tickK = easeOut(seg(t, 0.25, 0.55));
  const x = -900 * (1 - inK) - 900 * outK;
  const headlineAvailable = Math.max(120, maxWidth - 230);
  const headlineSize = Math.min(52, Math.max(18, headlineAvailable / Math.max(1, Array.from(headline).length * 0.62)));
  const tickerSize = ticker ? Math.min(30, Math.max(16, (maxWidth - 36) / Math.max(1, Array.from(ticker).length * 0.62))) : 20;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left, width: maxWidth, maxWidth, boxSizing: 'border-box', ...(top !== undefined ? { top } : vertical === 'top' ? { top: 120 } : { bottom: 120 }), transform: `translateX(${x}px) scale(${scale})`, transformOrigin: 'left top', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'stretch', width: '100%', minWidth: 0, boxSizing: 'border-box', boxShadow: '0 6px 18px rgba(0,0,0,0.45)' }}>
          <div style={{ background: '#e03a2f', color: '#fff', fontFamily: COND, fontWeight: 800, fontSize: 34, letterSpacing: '0.06em', padding: '10px 18px' }}>{tag.toUpperCase()}</div>
          <div style={{ background: 'rgba(14,16,30,0.92)', color: '#fff', fontFamily: COND, fontWeight: 700, fontSize: headlineSize, letterSpacing: '0.02em', padding: '6px 18px', flex: 1, minWidth: 0, whiteSpace: 'normal', overflowWrap: 'anywhere', wordBreak: 'normal', boxSizing: 'border-box' }}>{headline.toUpperCase()}</div>
        </div>
        {ticker && (
          <div style={{ opacity: tickK, transform: `translateX(${(1 - tickK) * -30}px)`, background: 'rgba(14,16,30,0.78)', color: C.goldHi, fontFamily: COND, fontWeight: 600, fontSize: tickerSize, letterSpacing: '0.05em', padding: '6px 18px', width: '100%', maxWidth, boxSizing: 'border-box', overflowWrap: 'anywhere' }}>{ticker.toUpperCase()}</div>
        )}
      </div>
    </AbsoluteFill>
  );
};
