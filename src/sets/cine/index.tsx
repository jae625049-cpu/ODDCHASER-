// Registers every entry of data/engine/cinematic-environments.json as a normal SetDef.
// Add or tune environments in the JSON file; no engine source changes are needed.
import React from 'react';
import type { SetDef } from '../index';
import config from '../../../data/engine/cinematic-environments.json';
import { buildLayout, TEMPLATES, type CineEntry } from './layout';
import { CineWorld } from './render';

const CINE_MOODS: Record<string, Record<string, string>> = {
  daylight: { accent: '#527b80', fabric: '#a65c61', gold: '#c7a050', glow: '#fff0c8', trim: '#eee8dc' },
  golden: { accent: '#597b68', fabric: '#a85d4e', gold: '#d6a64f', glow: '#ffe0a0', trim: '#ead5b4' },
  dusk: { accent: '#665f83', fabric: '#93637a', gold: '#c49b83', glow: '#e7b4c5', trim: '#d7c9d4' },
  night: { accent: '#506984', fabric: '#536682', gold: '#c5a66e', glow: '#9fcaff', trim: '#c6d2df' },
};
const CINE_VARIANTS: Array<Record<string, string>> = [
  {},
  { fabric: '#8b694f', accent: '#55756f', gold: '#d8b56a' },
  { fabric: '#6e6685', accent: '#58748a', gold: '#bd9a68' },
  { fabric: '#9a665f', accent: '#647b63', gold: '#d5ae72' },
];

function cinematicColors(palette: string, variant: number, explicit?: Record<string, string>) {
  const mood = /night|void/i.test(palette) ? 'night' : /dusk/i.test(palette) ? 'dusk' : /golden/i.test(palette) ? 'golden' : 'daylight';
  return { ...CINE_MOODS[mood], ...CINE_VARIANTS[Math.abs(Math.trunc(variant)) % CINE_VARIANTS.length], ...(explicit || {}) };
}

export function toSetDef(id: string, entry: CineEntry): SetDef {
  const layout = buildLayout(entry);
  const { w, d, h, interior } = layout;
  const component: SetDef['component'] = ({ t, variant = 0, time }) => {
    const v = Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) : 0;
    const variedEntry = React.useMemo(() => ({
      ...entry,
      params: {
        ...entry.params,
        seed: (entry.params?.seed ?? 1) + v * 7919,
        density: Math.max(0.65, Math.min(1, (entry.params?.density ?? 0.9) + (v === 0 ? 0 : v % 2 ? 0.05 : -0.05))),
      },
    }), [v]);
    const activeLayout = React.useMemo(() => v === 0 ? layout : buildLayout(variedEntry), [v, layout, variedEntry]);
    const colors = React.useMemo(() => cinematicColors(time || layout.palette, v, entry.params?.colors), [time, layout.palette, v]);
    return <CineWorld layout={activeLayout} colors={colors} t={t} />;
  };
  return {
    component, palette: layout.palette, marks: layout.marks, furniture: layout.seats, interior,
    ...(interior ? { room: { min: [-w / 2, 0, -d / 2] as [number, number, number], max: [w / 2, h, 40] as [number, number, number] } } : {}),
    cameraBlockers: layout.solids.filter(s => s.center[1] + s.halfExtents[1] > 0.9).map(s => ({ ...s, padding: 0.1 })),
    shadowCenter: [0, 1, -2], shadowBox: Math.min(30, Math.max(w, d) * 0.7),
    description: `${entry.description || TEMPLATES[entry.template].description} Marks: ${Object.keys(layout.marks).join(', ')}.`,
  };
}

export const CINE_SETS: Record<string, SetDef> = Object.fromEntries(
  Object.entries((config as { environments: Record<string, CineEntry> }).environments).map(([id, e]) => [`cine_${id}`, toSetDef(`cine_${id}`, e)]),
);
