import type { Kit } from '../arch/kit';

export type DimensionId = 'origin' | 'neo' | 'retro' | 'antiquity' | 'abyssal' | 'orbital' | 'unknown';
export type Tag = 'food' | 'drink' | 'culture' | 'nightlife' | 'shopping' | 'rest' | 'gaming';
export type Category = 'building' | 'decor' | 'landscape' | 'transport' | 'gateway';

interface BaseDef {
  id: string;
  name: string;
  /** One line shown in the catalog. */
  blurb: string;
  dimension: DimensionId;
  category: Category;
  /** Footprint in cells, at rotation 0 with the front facing +z. */
  w: number;
  d: number;
  price: number;
  unlockLevel: number;
  /** Procedural builder. A definition may instead name a GLB in `model`. */
  build: (kit: Kit, level: number) => void;
  model?: string;
  /** Lights, seats and signs added on top of a GLB. */
  dress?: (kit: Kit, level: number) => void;
}

export interface BusinessStats {
  tags: Partial<Record<Tag, number>>;
  /** Credits per in-game hour while open. */
  operating: number;
  capacity: number;
  transaction: number;
  /** Real seconds of simulated stay at 1x speed. */
  stay: [number, number];
  hours: [number, number];
  /** 0 = fully indoors, 1 = fully exposed to weather. */
  exposure: number;
  /** Extra appeal after dark. */
  night: number;
  quality: number;
}

export interface BuildingDef extends BaseDef {
  category: 'building' | 'gateway';
  /** Front-row cell offsets (0..w-1) that hold a door. */
  doors: number[];
  business?: BusinessStats;
  upgradeNames?: [string, string];
}

export interface DecorDef extends BaseDef {
  category: 'decor' | 'landscape';
  /** True if visitors must walk around the whole footprint. */
  blocks: boolean;
  /** Ambient desirability added to nearby cells. */
  beauty: number;
  /** Seats or standing spots offered to visitors. */
  hangout?: number;
}

export type PlaceDef = BuildingDef | DecorDef;
