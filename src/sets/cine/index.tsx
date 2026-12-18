// Registers every entry of data/engine/cinematic-environments.json as a normal SetDef.
// Add or tune environments in the JSON file; no engine source changes are needed.
import React from 'react';
import type { SetDef } from '../index';
import config from '../../../data/engine/cinematic-environments.json';
import { buildLayout, TEMPLATES, type CineEntry } from './layout';
import { CineWorld } from './render';

export function toSetDef(id: string, entry: CineEntry): SetDef {
  const layout = buildLayout(entry);
  const { w, d, h, interior } = layout;
  const component: SetDef['component'] = ({ t }) => <CineWorld layout={layout} colors={entry.params?.colors} t={t} />;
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
