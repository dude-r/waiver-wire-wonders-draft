import { cellIndex, inGrid } from '../core/constants';
import { getDef, isBuilding } from '../data/catalog';
import { Path, doorCells } from '../world/world';
import type { Game } from './game';

/** Lay out the established night district used for the main menu and Showcase mode. */
export function buildShowcase(g: Game): void {
  const w = g.world; g.unlocked.add('neo'); g.clock.hour = 21.6; g.weather.set('light', true); g.weather.locked = false;
  for (const p of [1, 2, 3, 6, 7, 8]) w.owned[p] = 1;
  const rect = (x0: number, z0: number, x1: number, z1: number, v: number): void => { const c: { i: number; v: number }[] = []; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (inGrid(x, z) && w.canPave(x, z, v as Path).ok) c.push({ i: cellIndex(x, z), v }); w.setPaths(c); };
  // Plaza, boulevard, south street, side streets, lanes.
  rect(32, 0, 44, 13, Path.Plaza); rect(26, 2, 31, 7, Path.Slab); rect(17, 14, 52, 16, Path.Slab); rect(17, 21, 61, 23, Path.Slab); rect(24, 4, 25, 30, Path.Slab); rect(32, 17, 43, 23, Path.Asphalt);
  rect(18, 13, 23, 13, Path.Slab); rect(45, 12, 61, 13, Path.Slab); rect(52, 14, 61, 15, Path.Slab); rect(49, 5, 52, 30, Path.Asphalt); rect(52, 5, 61, 6, Path.Asphalt); rect(57, 6, 57, 12, Path.Asphalt); rect(24, 29, 52, 30, Path.Slab); rect(34, 24, 35, 30, Path.Asphalt); rect(41, 24, 42, 30, Path.Asphalt); rect(58, 14, 61, 23, Path.Slab);
  rect(17, 0, 23, 7, Path.Lawn); rect(17, 24, 23, 30, Path.Lawn); rect(26, 0, 31, 1, Path.Lawn); rect(26, 8, 31, 9, Path.Lawn); rect(53, 24, 61, 30, Path.Lawn); rect(45, 0, 48, 6, Path.Lawn);
  const B = (id: string, x: number, z: number, rot = 0, level = 1): void => { const def = getDef(id); if (!w.check(def, x, z, rot).ok) return; const e = w.add(id, x, z, rot, level); g.economy.register(e); g.progression.collection.add(id); const b = g.economy.businesses.get(e.id); if (b) { b.rating = 3.6 + g.rng.next() * 0.9; b.fame = { origin: g.rng.range(0.25, 0.5), neo: g.rng.range(0.25, 0.5) }; } };
  B('diner', 26, 10, 0, 1); B('arcade', 45, 8, 0, 2); B('hotel', 19, 9, 0, 1); B('market', 26, 17, 0, 1); B('lounge', 44, 17, 0, 1); B('club', 53, 8, 0, 1); B('ramen', 58, 9, 0, 1); B('theater', 53, 16, 0, 1);
  B('pavilion', 33, 17, 0, 2); B('pavilion', 40, 17, 0, 1); B('coffee', 17, 18, 0, 2); B('convenience', 20, 19, 0, 1); B('neogate', 55, 2, 0); B('coffee', 27, 26, 0, 1); B('convenience', 31, 27, 0, 1); B('pavilion', 36, 26, 0, 1); B('ramen', 44, 26, 0, 2); B('convenience', 47, 27, 0, 1);
  // Elevated walkway with three landings.
  const deck: { i: number; v: number }[] = []; for (let x = 32; x <= 38; x++) deck.push({ i: cellIndex(x, 15), v: 1 }); for (let x = 38; x <= 44; x++) deck.push({ i: cellIndex(x, 14), v: 1 }); w.setDecks(deck);
  B('stairs', 29, 15, 3); B('stairs', 45, 14, 1); B('stairs', 38, 16, 0);
  // Plaza set pieces.
  B('fountain', 38, 6); B('maple', 33, 2); B('maple', 43, 3); B('maple', 32, 10); B('maple', 42, 11); B('monolith', 28, 4); B('stage', 36, 11, 2); B('torii', 49, 7, 0); B('torii', 57, 13, 0);
  for (const [x, z] of [[18, 2], [21, 4], [19, 6], [22, 1], [27, 0], [30, 0], [27, 8], [30, 9], [18, 25], [21, 27], [19, 29], [23, 25], [55, 25], [58, 27], [60, 25], [54, 29], [46, 1], [47, 4], [46, 5]] as const) B('parktree', x, z);
  // Dress every street: lamps on a rhythm, then seating, planting and curiosities in the gaps.
  const doors = new Set<number>(); for (const e of w.entities.values()) { const d = getDef(e.def); if (isBuilding(d)) for (const c of doorCells(d, e.x, e.z, e.rot)) doors.add(cellIndex(c.x, c.z)); }
  const small = ['bench', 'ferns', 'bollards', 'bench', 'hedge', 'news', 'bistro', 'bikes', 'ferns', 'kiosk', 'grate', 'bench'], neon = ['totem', 'vending', 'lanterns', 'grate', 'holo', 'bench', 'lanterns']; let k = 0;
  for (let z = 0; z < 32; z++) for (let x = 16; x < 64; x++) {
    const i = cellIndex(x, z); if (!w.walkableGround(x, z) || w.occupied[i] || doors.has(i) || w.deck[i] || z < 2) continue;
    const side = ([[0, -1, 0], [0, 1, 2], [-1, 0, 1], [1, 0, 3]] as const).find(([dx, dz]) => !w.walkableGround(x + dx, z + dz) && !(w.entityAt(x + dx, z + dz)?.def === 'stairs')); if (!side) continue;
    const along = side[2] % 2 ? z : x; if (along % 4 === 0) B('lamp', x, z, side[2]); else if (along % 4 === 2 && g.rng.chance(0.62)) B(x > 48 ? neon[k++ % neon.length]! : small[k++ % small.length]!, x, z, side[2]);
  }
  for (const [x, z, r] of [[36, 5, 1], [36, 8, 1], [42, 5, 3], [42, 8, 3], [38, 10, 0], [40, 4, 2]] as const) B('bench', x, z, r);
  B('festoon', 36, 20, 0); B('festoon', 38, 21, 0); B('festoon', 36, 22, 0); B('festoon', 40, 22, 0); B('grate', 40, 12); B('grate', 34, 8); B('grate', 37, 22); B('holo', 50, 12, 0); B('totem', 50, 17, 0);
  g.stats = { paved: 400, served: 1400, decor: 120, parcels: 5, upgrades: 4 }; g.bridgeUsed = true; for (const m of ['path', 'open', 'serve25', 'light', 'three', 'pop60', 'land', 'upgrade', 'bridge', 'gate2']) g.progression.completed.add(m);
  g.visitors.farewell = 0.72; g.reputation = 71;
}
