// IFOLOGY-style stat callout: chunky gold serif number with a cream condensed label.
import React from 'react';
import { AbsoluteFill } from 'remotion';
// Local/system font stacks: safe in offline and GitHub-hosted render workers.
const serif = 'Georgia, Liberation Serif, Times New Roman, serif';
const cond = 'Arial Narrow, Liberation Sans Narrow, Arial, sans-serif';

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const backOut = (x: number) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

export const StatCallout: React.FC<{
  t: number; // seconds since the callout starts
  big: (k: number) => string; // value text for count-up progress k (0..1)
  small?: (k: number) => string;
  countDur?: number;
  x?: number; y?: number;
  align?: 'left' | 'center' | 'right';
  size?: number; maxWidth?: number;
}> = ({ t, big, small, countDur = 0.35, x = 120, y = 110, align = 'left', size = 150, maxWidth = 760 }) => {
  if (t < 0) return null;
  const pop = backOut(clamp01(t / 0.22));
  const k = clamp01(t / countDur);
  const kk = 1 - Math.pow(1 - k, 3);
  const line = clamp01((t - 0.12) / 0.25);
  // Keep large values and labels inside a conservative 42% frame-width safe area.
  // This prevents long financial figures from running into signage or off-screen.
  const sample = big(1);
  const fitScale = Math.min(1, maxWidth / Math.max(1, Array.from(sample).length * size * 0.64));
  const fittedSize = Math.max(24, Math.floor(size * fitScale));
  const labelSample = small ? small(1) : '';
  const labelScale = labelSample.length > 20 ? Math.max(0.45, Math.min(1, (maxWidth - 36) / Math.max(1, labelSample.length * fittedSize * 0.34))) : 1;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute', left: x, top: y, width: maxWidth, maxWidth: 'calc(100vw - 128px)', boxSizing: 'border-box',
          transform: `translate(${align === 'center' ? '-50%' : align === 'right' ? '-100%' : '0'}, 0) scale(${0.6 + 0.4 * pop})`,
          transformOrigin: align === 'left' ? 'left center' : align === 'right' ? 'right center' : 'center', opacity: clamp01(t / 0.08), textAlign: align,
        }}
      >
        <div
          style={{
            fontFamily: serif, fontSize: fittedSize, lineHeight: 0.98, letterSpacing: 1, maxWidth, overflowWrap: 'anywhere',
            background: 'linear-gradient(180deg, #fff1c2 0%, #ffd56b 45%, #f0a531 100%)',
            WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
            filter: 'drop-shadow(0 5px 0 rgba(46,18,84,0.95)) drop-shadow(0 12px 22px rgba(0,0,0,0.5))',
          }}
        >
          {big(kk)}
        </div>
        <div style={{ height: 6, marginTop: 10, width: `${line * 100}%`, background: 'linear-gradient(90deg,#ffd56b,#f0a531)', borderRadius: 3, boxShadow: '0 3px 0 rgba(40,16,70,0.8)' }} />
        {small && (
          <div style={{ fontFamily: cond, fontWeight: 800, fontSize: fittedSize * 0.32 * labelScale, letterSpacing: Math.min(4, fittedSize * 0.025), width: '100%', maxWidth, boxSizing: 'border-box', whiteSpace: 'normal', overflowWrap: 'anywhere', wordBreak: 'normal', color: '#fff6e2', marginTop: 10, textShadow: '0 3px 0 rgba(46,18,84,0.95), 0 0 18px rgba(20,8,40,0.7)' }}>
            {small(kk)}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
