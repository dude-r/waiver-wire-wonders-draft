import * as O from '../arch/buildings_origin';
import * as N from '../arch/buildings_neo';
import * as D from '../arch/decor';
import type { BuildingDef, DecorDef, PlaceDef } from './types';

/**
 * Every placeable object. To add one, append a definition with a `build` function (or a GLB `model` path):
 * placement, economy, visitors, rendering, catalog thumbnails and saves all read from here.
 */
export const BUILDINGS: BuildingDef[] = [
  { id: 'convenience', name: 'Night & Day', blurb: 'Convenience store. Cheap, bright and never closed.', dimension: 'origin', category: 'building', w: 3, d: 2, price: 3200, unlockLevel: 1, doors: [1], build: O.convenience,
    business: { tags: { shopping: 0.5, food: 0.45, drink: 0.3 }, operating: 55, capacity: 10, transaction: 9, stay: [7, 14], hours: [0, 24], exposure: 0, night: 0.15, quality: 0.45 }, upgradeNames: ['Poster wall', 'Second storey'] },
  { id: 'coffee', name: 'Halflight Coffee', blurb: 'Corner cafe under a sawtooth roof.', dimension: 'origin', category: 'building', w: 3, d: 3, price: 4500, unlockLevel: 1, doors: [1], build: O.coffeeHouse,
    business: { tags: { drink: 0.8, food: 0.3, rest: 0.45 }, operating: 70, capacity: 16, transaction: 12, stay: [16, 32], hours: [6, 23], exposure: 0.15, night: -0.1, quality: 0.6 }, upgradeNames: ['Terrace lighting', 'Reading loft'] },
  { id: 'pavilion', name: 'Street Kitchen', blurb: 'Open-air stalls, charcoal and steam.', dimension: 'origin', category: 'building', w: 3, d: 3, price: 5200, unlockLevel: 1, doors: [0, 1, 2], build: O.foodPavilion,
    business: { tags: { food: 0.9, culture: 0.15 }, operating: 80, capacity: 18, transaction: 14, stay: [14, 28], hours: [10, 3], exposure: 0.55, night: 0.35, quality: 0.6 }, upgradeNames: ['Third stall', 'Lightboard'] },
  { id: 'diner', name: 'Lucky Meridian', blurb: 'Chrome dining car with a brick kitchen behind.', dimension: 'origin', category: 'building', w: 6, d: 4, price: 8800, unlockLevel: 1, doors: [2, 3], build: O.chromeDiner,
    business: { tags: { food: 0.95, drink: 0.35, rest: 0.25 }, operating: 135, capacity: 30, transaction: 21, stay: [22, 42], hours: [6, 2], exposure: 0, night: 0.3, quality: 0.7 }, upgradeNames: ['Pavement tables', 'Upper dining room'] },
  { id: 'market', name: 'Foundry Market Hall', blurb: 'Iron and glass vault over dozens of stalls.', dimension: 'origin', category: 'building', w: 6, d: 4, price: 14500, unlockLevel: 2, doors: [2, 3], build: O.marketHall,
    business: { tags: { shopping: 0.95, food: 0.5, culture: 0.3 }, operating: 210, capacity: 46, transaction: 24, stay: [24, 46], hours: [8, 23], exposure: 0, night: 0.05, quality: 0.72 }, upgradeNames: ['Street stalls', 'Corner towers'] },
  { id: 'lounge', name: 'The Parapet', blurb: 'Rooftop bar strung with festoon lights.', dimension: 'origin', category: 'building', w: 5, d: 4, price: 19500, unlockLevel: 3, doors: [2], build: O.rooftopLounge,
    business: { tags: { drink: 0.95, nightlife: 0.75, rest: 0.25 }, operating: 250, capacity: 40, transaction: 34, stay: [28, 55], hours: [16, 4], exposure: 0.45, night: 0.6, quality: 0.82 }, upgradeNames: ['Fire bowls', 'Upper gallery'] },
  { id: 'hotel', name: 'The Aldersgate', blurb: 'Boutique hotel. Tired visitors stay longer.', dimension: 'origin', category: 'building', w: 4, d: 4, price: 24000, unlockLevel: 4, doors: [1, 2], build: O.boutiqueHotel,
    business: { tags: { rest: 1, drink: 0.2 }, operating: 280, capacity: 36, transaction: 78, stay: [55, 95], hours: [0, 24], exposure: 0, night: 0.3, quality: 0.85 }, upgradeNames: ['Garden forecourt and extra floor', 'Penthouse floor'] },
  { id: 'theater', name: 'Orpheum', blurb: 'Deco picture palace. Crowds arrive for the evening show.', dimension: 'origin', category: 'building', w: 5, d: 5, price: 32000, unlockLevel: 5, doors: [1, 2, 3], build: O.theater,
    business: { tags: { culture: 1, nightlife: 0.35 }, operating: 340, capacity: 70, transaction: 42, stay: [40, 70], hours: [13, 2], exposure: 0, night: 0.4, quality: 0.9 }, upgradeNames: ['Poster galleries', 'Raised fly tower'] },
  { id: 'neogate', name: 'Neo Tokyo Gateway', blurb: 'Opens a second dimension and its population.', dimension: 'neo', category: 'gateway', w: 5, d: 3, price: 30000, unlockLevel: 4, doors: [1, 2, 3], build: N.neoGateway },
  { id: 'ramen', name: 'Kumo Ramen', blurb: 'Timber ramen house with a steaming counter.', dimension: 'neo', category: 'building', w: 3, d: 3, price: 9500, unlockLevel: 4, doors: [0, 1, 2], build: N.ramenHouse,
    business: { tags: { food: 1, culture: 0.3 }, operating: 120, capacity: 18, transaction: 23, stay: [16, 30], hours: [11, 5], exposure: 0.2, night: 0.45, quality: 0.85 }, upgradeNames: ['Lane tables', 'Third roof'] },
  { id: 'arcade', name: 'Polybius Tower', blurb: 'Four glass floors of machines and claw games.', dimension: 'neo', category: 'building', w: 4, d: 4, price: 26000, unlockLevel: 4, doors: [1, 2], build: N.arcadeTower,
    business: { tags: { gaming: 1, nightlife: 0.35, shopping: 0.15 }, operating: 300, capacity: 64, transaction: 31, stay: [26, 60], hours: [10, 5], exposure: 0, night: 0.45, quality: 0.85 }, upgradeNames: ['Fifth floor', 'Sixth floor'] },
  { id: 'club', name: 'Vanta', blurb: 'A dark monolith with a line outside.', dimension: 'neo', category: 'building', w: 4, d: 4, price: 29000, unlockLevel: 5, doors: [1, 2], build: N.nightclub,
    business: { tags: { nightlife: 1, drink: 0.6 }, operating: 330, capacity: 56, transaction: 45, stay: [40, 80], hours: [20, 6], exposure: 0, night: 0.8, quality: 0.85 }, upgradeNames: ['Twin searchlights', 'Raised tower'] },
];

const decor = (id: string, name: string, blurb: string, w: number, d: number, price: number, beauty: number, build: DecorDef['build'], o: Partial<DecorDef> = {}): DecorDef =>
  ({ id, name, blurb, w, d, price, beauty, build, dimension: 'origin', category: 'decor', unlockLevel: 1, blocks: false, ...o });

export const DECOR: DecorDef[] = [
  decor('lamp', 'Street lamp', 'A pool of tungsten light.', 1, 1, 60, 1, D.streetLamp),
  decor('bench', 'Slatted bench', 'Tired visitors rest here.', 1, 1, 80, 0.6, D.bench, { hangout: 3 }),
  decor('bollards', 'Lit bollards', 'Low amber edge lighting.', 1, 1, 70, 0.6, D.bollards),
  decor('bistro', 'Pavement tables', 'Free seating beneath a parasol.', 1, 1, 160, 0.9, D.bistroSet, { hangout: 4 }),
  decor('grate', 'Steam grate', 'The city breathes.', 1, 1, 90, 0.5, D.steamGrate),
  decor('kiosk', 'Wayfinding kiosk', 'Helps visitors discover more places.', 1, 1, 220, 0.5, D.infoKiosk, { hangout: 1 }),
  decor('news', 'News stand', 'Evening edition, small change.', 1, 1, 260, 0.8, D.newsStand, { hangout: 1, unlockLevel: 2 }),
  decor('bikes', 'Cycle rack', 'Someone always leaves one behind.', 1, 1, 60, 0.3, D.bikeRack),
  decor('festoon', 'Festoon lights', 'Bulbs strung across the way.', 2, 1, 190, 1.4, D.stringLights),
  decor('stage', 'Busker stage', 'A performer plays here after dark.', 1, 1, 420, 2.2, D.buskerStage, { hangout: 1, unlockLevel: 2 }),
  decor('fountain', 'Kinetic fountain', 'A plaza centrepiece of steel and lit water.', 3, 3, 3800, 7, D.kineticFountain, { blocks: true, hangout: 8, unlockLevel: 2 }),
  decor('monolith', 'Split monolith', 'Two slabs and the light between them.', 2, 2, 1900, 4, D.monolith, { blocks: true, hangout: 4, unlockLevel: 3 }),
  decor('totem', 'Neon totem', 'Vertical sign from the electric quarter.', 1, 1, 380, 1.6, D.neonTotem, { dimension: 'neo', unlockLevel: 4 }),
  decor('holo', 'Hologram pylon', 'Animated advertising in thin air.', 1, 1, 640, 2, D.holoPylon, { dimension: 'neo', unlockLevel: 4 }),
  decor('lanterns', 'Lantern arch', 'Red paper light over a lane.', 1, 1, 240, 1.5, D.lanternArch, { dimension: 'neo', unlockLevel: 4 }),
  decor('vending', 'Vending machines', 'Three machines, always lit.', 1, 1, 300, 0.8, D.vending, { dimension: 'neo', unlockLevel: 4 }),
  decor('torii', 'Neon torii', 'A threshold between neighbourhoods.', 2, 1, 1200, 3, D.neonTorii, { dimension: 'neo', unlockLevel: 5 }),
  decor('maple', 'Crimson maple', 'An uplit maple in a round planter.', 2, 2, 750, 3.5, D.maple, { category: 'landscape', blocks: true }),
  decor('sapling', 'Boxed tree', 'A small tree for tight streets.', 1, 1, 260, 1.5, D.sapling, { category: 'landscape', blocks: true }),
  decor('hedge', 'Clipped hedge', 'Soft edge with a hidden light.', 1, 1, 120, 0.9, D.hedge, { category: 'landscape' }),
  decor('ferns', 'Fern trough', 'Shade planting for alleys.', 1, 1, 110, 0.9, D.fernBed, { category: 'landscape' }),
  decor('parktree', 'Lawn tree', 'Best planted on grass.', 1, 1, 220, 1.6, D.lawnTree, { category: 'landscape', blocks: true }),
];

/** Vertical circulation. Handled by navigation as a link between levels. */
export const STAIRS: DecorDef = { id: 'stairs', name: 'Walkway stairs', blurb: 'Links street level to elevated walkways.', dimension: 'origin', category: 'decor', w: 1, d: 3, price: 480, unlockLevel: 1, blocks: true, beauty: 0, build: D.stairs };

const all = new Map<string, PlaceDef>([...BUILDINGS, ...DECOR, STAIRS].map((d) => [d.id, d]));

export const hasDef = (id: string): boolean => all.has(id);
export const getDef = (id: string): PlaceDef => {
  const d = all.get(id);
  if (!d) throw new Error(`Unknown definition ${id}`);
  return d;
};
export const allDefs = (): PlaceDef[] => [...all.values()];
export const isBuilding = (d: PlaceDef): d is BuildingDef => 'doors' in d;

export const PATHS = [
  { id: 1, name: 'Stone slab', blurb: 'Main streets and pavements.', price: 12 },
  { id: 2, name: 'Alley asphalt', blurb: 'Dark, wet and narrow.', price: 8 },
  { id: 3, name: 'Plaza inlay', blurb: 'Banded stone for gathering places.', price: 18 },
] as const;
export const LAWN_PRICE = 10;
export const DECK_PRICE = 65;
export const PARCEL_BASE_PRICE = 9000;
