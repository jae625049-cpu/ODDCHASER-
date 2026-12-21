// ODDCHASER hero: preserve the same pure-black stickman silhouette in every episode.
// No clothing, coloured trim or shoes; the established face and cream crescent remain unchanged.
import type { CastMember } from './types';

export const CAST: Record<string, CastMember> = {
  hero: {
    name: 'Hero',
    top: 'none',
    bottom: 'none',
    hair: 'none',
  },
  // Supporting cast uses distinct coordinated palettes; black heads and limbs stay consistent.
  bestie: { name: 'Best friend', top: 'jacket', topColor: '#7655c7', accent: '#e6d7ff', bottom: 'pants', bottomColor: '#30334c', shoes: '#ec8c42', hat: 'cap', hatColor: '#ec8c42' },
  sister: { name: 'Sister', top: 'hoodie', topColor: '#168f91', accent: '#a4eee1', bottom: 'pants', bottomColor: '#49315e', shoes: '#f8e9ce', hair: 'long', height: 0.82 },
  mom: { name: 'Mom', top: 'jacket', topColor: '#c85b79', accent: '#ffe2c6', bottom: 'skirt', bottomColor: '#50395b', shoes: '#704238', hair: 'bun' },
  dad: { name: 'Dad', top: 'jacket', topColor: '#a56632', accent: '#ffe2a0', bottom: 'pants', bottomColor: '#423b50', shoes: '#58382e', glasses: true, glassesColor: '#9ce3df' },
  teacher: { name: 'Teacher', top: 'suit', topColor: '#527a54', accent: '#e9b655', bottom: 'pants', bottomColor: '#344339', shoes: '#302d36', glasses: true, glassesColor: '#9ce3df', hair: 'bob' },
  coach: { name: 'Coach', top: 'jacket', topColor: '#7547a2', accent: '#f8e9ce', bottom: 'pants', bottomColor: '#342d4b', shoes: '#f8e9ce', hat: 'cap', hatColor: '#342d4b' },
  rival: { name: 'Rival', top: 'jacket', topColor: '#b44656', accent: '#442b40', bottom: 'pants', bottomColor: '#442b40', shoes: '#f2cdb0', hair: 'spiky' },
  scientist: { name: 'Scientist', top: 'coat', topColor: '#b7d9cf', accent: '#4c817a', bottom: 'pants', bottomColor: '#44526c', shoes: '#302d36', glasses: true, glassesColor: '#e4b467', hair: 'curly' },
  kid: { name: 'Kid', top: 'tee', topColor: '#ec8c42', bottom: 'shorts', bottomColor: '#dc8243', shoes: '#f8e9ce', height: 0.66, hair: 'spiky' },
  extraA: { top: 'hoodie', topColor: '#dc8243', accent: '#a8e2d6', bottom: 'pants', bottomColor: '#38334d', shoes: '#f8e9ce' },
  extraB: { top: 'jacket', topColor: '#4085b0', accent: '#c6eaff', bottom: 'pants', bottomColor: '#344339', shoes: '#302d36', hair: 'bun' },
  extraC: { top: 'tee', topColor: '#8b69c4', bottom: 'pants', bottomColor: '#49315e', shoes: '#f8e9ce', hair: 'ponytail' },
};
