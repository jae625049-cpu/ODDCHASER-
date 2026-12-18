// Chapter tag in a corner over a 3D shot: small cream condensed caps with a gold tick, typed on
// (typewriter with a gold cursor) or slid in. "RULE 3", "DAY 1", "EARTH. EARLIER THAT NIGHT."
//
// Props
//   t        seconds since the label appears (nothing for t < 0)
//   text     the tag text (rendered in caps)
//   corner   'tl' (default) | 'tr' | 'bl' | 'br'
//   mode     'type' (default, typewriter) | 'slide'
//   dur      seconds on screen; slides/fades out over the last 0.3 s (omit = stays)
//   size     font size in px (default 46)
//   accent   tick/cursor colour (default gold)
//   W, H     frame size (default 1920×1080)
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, COND, clamp01, easeIn, easeOut, seg } from '../cards/kit';

export const Label: React.FC<{
  t: number; text: string; corner?: 'tl' | 'tr' | 'bl' | 'br'; mode?: 'type' | 'slide'; dur?: number; size?: number; accent?: string; W?: number; H?: number; maxWidth?: number; x?: number; y?: number; align?: 'left' | 'center' | 'right';
}> = ({ t, text, corner = 'tl', mode = 'type', dur, size = 46, accent = C.goldHi, W = 1920, H = 1080, maxWidth = W - 240, x, y, align = 'left' }) => {
  if (t < 0) return null;
  const custom = x !== undefined && y !== undefined;
  const right = custom ? align === 'right' : corner === 'tr' || corner === 'br';
  const bottom = corner === 'bl' || corner === 'br';
  const chars = Array.from(text.toUpperCase());
  const fittedSize = Math.min(size, Math.max(18, (maxWidth - 56) / Math.max(1, chars.length * 0.98)));
  const textMaxWidth = Math.max(120, maxWidth - fittedSize * 0.8);
  const fittedGap = fittedSize * 0.38;
  const outK = dur != null ? easeIn(seg(t, dur - 0.3, dur)) : 0;
  if (outK >= 1) return null;

  const bar = easeOut(seg(t, 0, 0.18));
  const typeStart = 0.12;
  const cps = Math.max(22, chars.length / 0.7); // whole tag typed in ≤ 0.7 s
  const typed = mode === 'type' ? Math.floor(clamp01((t - typeStart) * cps / chars.length) * chars.length + 1e-6) : chars.length;
  const typingDone = typeStart + chars.length / cps;
  const cursorOn = mode === 'type' && t < typingDone + 0.9 && (t < typingDone || Math.floor((t - typingDone) * 3.4) % 2 === 0);
  const slide = mode === 'slide' ? easeOut(seg(t, 0.08, 0.45)) : 1;

  const shadow = `0 2px 0 rgba(10,8,25,0.85), 0 0 14px rgba(0,0,0,0.55), 0 0 3px rgba(0,0,0,0.6)`;
  const tick = (
    <div
      style={{
        position: 'relative', width: Math.max(4, fittedSize * 0.12), height: fittedSize * 1.05 * bar, borderRadius: 4, background: accent, alignSelf: 'center',
        boxShadow: `0 0 10px rgba(255,200,90,0.55), 0 2px 0 rgba(10,8,25,0.7)`,
      }}
    />
  );
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          ...(custom ? { left: x, top: y } : { [right ? 'right' : 'left']: 86, [bottom ? 'bottom' : 'top']: 76 }),
          display: 'flex', flexDirection: (custom ? align === 'right' : right) ? 'row-reverse' : 'row', alignItems: 'center', gap: fittedGap, width: maxWidth, maxWidth, boxSizing: 'border-box',
          opacity: 1 - outK, transform: custom ? `translateX(${align === 'right' ? '-100%' : align === 'center' ? '-50%' : '0'}) translateX(${(align === 'right' ? 1 : -1) * outK * 40}px)` : `translateX(${(right ? 1 : -1) * outK * 40}px)`,
        }}
      >
        {/* soft dark scrim so cream text reads over bright daytime shots */}
        <div
          style={{
            position: 'absolute', [right ? 'right' : 'left']: -fittedSize * 0.9, top: -fittedSize * 0.5, bottom: -fittedSize * 0.5,
            width: `min(${maxWidth}px, calc(${(100 * Math.max(typed, 1)) / chars.length}% + ${fittedSize * 2.4}px))`,
            background: `linear-gradient(${right ? 270 : 90}deg, rgba(8,10,30,0.42) 0%, rgba(8,10,30,0.3) 60%, rgba(8,10,30,0) 100%)`,
            filter: `blur(${fittedSize * 0.3}px)`, opacity: bar, borderRadius: fittedSize,
          }}
        />
        {tick}
        <div style={{ position: 'relative', overflow: 'hidden', width: textMaxWidth, maxWidth: textMaxWidth, minWidth: 0, padding: '6px 4px', margin: '-6px -4px' }}>
          <div
            style={{
              fontFamily: COND, fontWeight: 800, fontSize: fittedSize, lineHeight: 1.05, letterSpacing: '0.2em', color: '#fff8ea', whiteSpace: 'normal', overflowWrap: 'anywhere', wordBreak: 'break-word', maxWidth: textMaxWidth,
              textShadow: shadow, transform: `translateX(${(1 - slide) * (right ? 1 : -1) * 110}%)`, textAlign: right ? 'right' : 'left',
            }}
          >
            {chars.map((ch, i) => (
              <React.Fragment key={i}>
                <span style={{ opacity: i < typed ? 1 : 0 }}>{ch}</span>
                {cursorOn && i === typed - 1 && <Cursor size={fittedSize} color={accent} />}
              </React.Fragment>
            ))}
            {cursorOn && typed === 0 && <Cursor size={fittedSize} color={accent} />}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Cursor: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <span style={{ position: 'relative', display: 'inline-block', width: 0 }}>
    <span style={{ position: 'absolute', left: size * 0.06, top: -size * 0.82, width: size * 0.09, height: size * 0.9, background: color, boxShadow: '0 0 8px rgba(255,200,90,0.6)' }} />
  </span>
);
