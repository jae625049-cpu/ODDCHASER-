import type { CastMember } from '../types';

type WardrobePalette = Pick<CastMember, 'top' | 'topColor' | 'accent' | 'bottom' | 'bottomColor' | 'shoes' | 'hair' | 'hairColor' | 'hat' | 'hatColor' | 'glasses' | 'glassesColor' | 'headphones'>;

// Stable identity palettes: deterministic across renders, devices and out-of-order frame evaluation.
const PALETTES: WardrobePalette[] = [
  { top: 'hoodie', topColor: '#684FC7', accent: '#AEE9DD', bottom: 'pants', bottomColor: '#24243B', shoes: '#F5F0E5', hair: 'none', hairColor: '#211F2C' },
  { top: 'jacket', topColor: '#249B70', accent: '#C9F3DE', bottom: 'pants', bottomColor: '#243F38', shoes: '#E7F2E9', hair: 'spiky', hairColor: '#242C3B', hat: 'cap', hatColor: '#E9BA55' },
  { top: 'hoodie', topColor: '#E66E58', accent: '#FFD1C1', bottom: 'pants', bottomColor: '#34466F', shoes: '#FFFFFF', hair: 'long', hairColor: '#5B3158' },
  { top: 'jacket', topColor: '#168B95', accent: '#BCE9E3', bottom: 'skirt', bottomColor: '#574268', shoes: '#D7B18A', hair: 'bun', hairColor: '#39282E' },
  { top: 'jacket', topColor: '#3972B8', accent: '#D6E5F6', bottom: 'pants', bottomColor: '#3A4152', shoes: '#B78A62', hair: 'none', hairColor: '#292D38', glasses: true, glassesColor: '#9FD3F2' },
  { top: 'suit', topColor: '#88516E', accent: '#EBD2E0', bottom: 'pants', bottomColor: '#3C334A', shoes: '#2B2622', hair: 'bob', hairColor: '#33243A' },
  { top: 'jacket', topColor: '#B9782D', accent: '#FFE2A3', bottom: 'pants', bottomColor: '#2F3548', shoes: '#FFFFFF', hair: 'none', hairColor: '#68412A', hat: 'cap', hatColor: '#2F3548' },
  { top: 'jacket', topColor: '#56636D', accent: '#D6DADF', bottom: 'pants', bottomColor: '#252A33', shoes: '#E8E4DA', hair: 'spiky', hairColor: '#3D3151' },
  { top: 'coat', topColor: '#E5E7E4', accent: '#70BACD', bottom: 'pants', bottomColor: '#364555', shoes: '#2B2622', hair: 'curly', hairColor: '#514238' },
  { top: 'tee', topColor: '#DBAE2E', accent: '#FFF0B6', bottom: 'shorts', bottomColor: '#356BAF', shoes: '#FFFFFF', hair: 'spiky', hairColor: '#62402B' },
  { top: 'hoodie', topColor: '#268BB7', accent: '#BCEBFA', bottom: 'pants', bottomColor: '#263A53', shoes: '#FFFFFF', hair: 'afro', hairColor: '#282D36' },
  { top: 'jacket', topColor: '#B85D37', accent: '#FFD6B0', bottom: 'pants', bottomColor: '#46302A', shoes: '#E9CFAB', hair: 'bun', hairColor: '#653B2F' },
  { top: 'tee', topColor: '#B45BA2', accent: '#F4C9E9', bottom: 'pants', bottomColor: '#3C355B', shoes: '#FFFFFF', hair: 'ponytail', hairColor: '#49304E', headphones: '#30394A' },
  { top: 'coat', topColor: '#477D83', accent: '#BDE4E1', bottom: 'pants', bottomColor: '#293C4B', shoes: '#E9E1D1', hair: 'curly', hairColor: '#332A27' },
  { top: 'dress', topColor: '#A05B36', accent: '#F1D0A5', bottom: 'skirt', bottomColor: '#4D3440', shoes: '#F2E8D8', hair: 'long', hairColor: '#68442F' },
  { top: 'tee', topColor: '#557B3E', accent: '#D8E8B8', bottom: 'shorts', bottomColor: '#303D2B', shoes: '#F4E9D9', hair: 'spiky', hairColor: '#303C2A' },
];

const HEX = /^#[0-9a-f]{6}$/i;
const hash = (value: string): number => {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return h >>> 0;
};

export function defaultWardrobe(id: string): CastMember {
  const palette = PALETTES[hash(id) % PALETTES.length];
  return { name: id, ...palette };
}

/**
 * Merge episode-specific character metadata over a stable identity outfit.
 * Missing fields (or an accidental "none" garment) never erase the production wardrobe.
 */
export function completeWardrobe(id: string, base?: CastMember, override?: CastMember): CastMember {
  const fallback = defaultWardrobe(id);
  const merged: CastMember = { ...fallback, ...(base || {}), ...(override || {}) };
  const garment = <T extends string | undefined>(value: T, fallbackValue: T): T =>
    value && value !== 'none' ? value : fallbackValue;
  const color = (value: string | undefined, fallbackValue: string | undefined): string =>
    value && HEX.test(value) ? value : (fallbackValue || '#6F45B8');

  return {
    ...merged,
    name: merged.name || id,
    top: garment(merged.top, fallback.top),
    topColor: color(merged.topColor, fallback.topColor),
    accent: color(merged.accent, fallback.accent),
    bottom: garment(merged.bottom, fallback.bottom),
    bottomColor: color(merged.bottomColor, fallback.bottomColor),
    shoes: color(merged.shoes, fallback.shoes),
    hair: merged.hair ?? fallback.hair,
    hairColor: color(merged.hairColor, fallback.hairColor),
  };
}
