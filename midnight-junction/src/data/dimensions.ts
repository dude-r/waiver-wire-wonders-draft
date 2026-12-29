import type { DimensionId, Tag } from './types';

export interface DimensionDef {
  id: DimensionId;
  name: string;
  subtitle: string;
  playable: boolean;
  /** Baseline tastes. Individuals vary around these. */
  tastes: Record<Tag, number>;
  budget: [number, number];
  coats: number[];
  accents: number[];
  /** Share of visitors with luminous accents. */
  glow: number;
  first: string[];
  last: string[];
}

/** Playable dimensions carry a population. The rest are listed so progression can show what lies ahead. */
export const DIMENSIONS: DimensionDef[] = [
  {
    id: 'origin', name: 'The Origin', subtitle: 'Industrial metropolis', playable: true,
    tastes: { food: 0.75, drink: 0.6, culture: 0.55, nightlife: 0.45, shopping: 0.5, rest: 0.4, gaming: 0.3 },
    budget: [60, 260],
    coats: [0x1d2026, 0x2b2f36, 0x3a332c, 0x20262e, 0x4a4038, 0x15171b, 0x3d1f22, 0x59524a, 0x2a3440],
    accents: [0x8a7b66, 0x7a2a2c, 0x4a5a6a], glow: 0.02,
    first: ['Ada', 'Bram', 'Celia', 'Dorian', 'Edda', 'Felix', 'Greta', 'Hollis', 'Ines', 'Jonah', 'Kit', 'Lena', 'Milo', 'Nora', 'Otis', 'Petra', 'Quinn', 'Rosa', 'Silas', 'Tess', 'Una', 'Viggo', 'Wren', 'Yusuf', 'Zadie', 'Marlow', 'Imogen', 'Cassius'],
    last: ['Ashdown', 'Bellamy', 'Crane', 'Draper', 'Ellery', 'Fenwick', 'Garrow', 'Hale', 'Ingram', 'Keller', 'Lomax', 'Mercer', 'Nash', 'Okafor', 'Pryce', 'Rourke', 'Sato', 'Thorne', 'Vance', 'Whitlock', 'Bell', 'Santos'],
  },
  {
    id: 'neo', name: 'Neo Tokyo', subtitle: 'Vertical city of light', playable: true,
    tastes: { food: 0.7, drink: 0.45, culture: 0.4, nightlife: 0.75, shopping: 0.55, rest: 0.35, gaming: 0.85 },
    budget: [90, 340],
    coats: [0x101218, 0x1a1c28, 0x2a1830, 0x0e2028, 0x30343c, 0x5a5e66, 0x12141a],
    accents: [0x33d6ff, 0xff3d8a, 0x9a6bff, 0xff7a3d], glow: 0.55,
    first: ['Akira', 'Botan', 'Chie', 'Daichi', 'Emi', 'Fuyu', 'Genji', 'Haru', 'Isao', 'Jun', 'Kaede', 'Mirai', 'Nao', 'Ren', 'Sora', 'Tomo', 'Umi', 'Yori', 'Zen', 'Rei', 'Kiko', 'Hoshi'],
    last: ['Amano', 'Kurogane', 'Shirase', 'Tachibana', 'Mizuno', 'Hoshino', 'Kisaragi', 'Onodera', 'Vector-9', 'Nakatomi', 'Aoyama', 'Kagemori', 'Unit 04', 'Shinkai'],
  },
  ...([
    ['retro', 'Retro America', 'Chrome, neon and open roads'],
    ['antiquity', 'Imperial Antiquity', 'Monuments of an empire that never fell'],
    ['abyssal', 'Abyssal City', 'A civilization under glass'],
    ['orbital', 'Orbital Frontier', 'Beyond the last station'],
    ['unknown', 'The Unknown', 'No survey has returned'],
  ] as [DimensionId, string, string][]).map(([id, name, subtitle]): DimensionDef => ({
    id, name, subtitle, playable: false,
    tastes: { food: 0.5, drink: 0.5, culture: 0.5, nightlife: 0.5, shopping: 0.5, rest: 0.5, gaming: 0.5 },
    budget: [0, 0], coats: [], accents: [], glow: 0, first: [], last: [],
  })),
];

export const dimension = (id: DimensionId): DimensionDef => DIMENSIONS.find((d) => d.id === id)!;
