import { CELLS, GRID_H, GRID_W, cellIndex, inGrid } from '../core/constants';
import { clamp } from '../core/rng';
import { getDef } from '../data/catalog';
import type { Game } from '../sim/game';
import { doorCells, footprint } from '../world/world';

export type OverlayId = 'traffic' | 'profit' | 'happiness' | 'congestion' | 'popularity' | 'access';
export const OVERLAYS: { id: OverlayId; name: string; low: string; high: string; note: string }[] = [
  { id: 'traffic', name: 'Foot traffic', low: 'Quiet', high: 'Busy', note: 'Where people have been walking' }, { id: 'profit', name: 'Profitability', low: 'Losing', high: 'Earning', note: 'Net result per building today' }, { id: 'happiness', name: 'Happiness', low: 'Unhappy', high: 'Happy', note: 'Mood of passers-by' },
  { id: 'congestion', name: 'Congestion', low: 'Free', high: 'Packed', note: 'How crowded each square is now' }, { id: 'popularity', name: 'Popularity', low: 'Ignored', high: 'Sought after', note: 'Demand and rating per building' }, { id: 'access', name: 'Accessibility', low: 'Cut off', high: 'Close', note: 'Walking distance from a gateway' },
];

/** Per-cell values 0..1 for the ground shader, or -1 where there is nothing to show. */
export function overlayValues(g: Game, id: OverlayId): Float32Array {
  const out = new Float32Array(CELLS).fill(-1), W = g.world, V = g.visitors, walk = (i: number): boolean => W.walkableGround(i % GRID_W, Math.floor(i / GRID_W)) || !!W.deck[i];
  if (id === 'traffic' || id === 'congestion' || id === 'happiness') { for (let i = 0; i < CELLS; i++) if (walk(i)) out[i] = id === 'traffic' ? clamp((V.traffic[i]! + V.traffic[CELLS + i]!) / 2.2, 0, 1) : id === 'congestion' ? clamp(Math.max(g.nav.congestion[i]!, g.nav.congestion[CELLS + i]!) / 8, 0, 1) : V.mood[i]! > 0.02 ? clamp((V.mood[i]! - 0.25) / 0.65, 0, 1) : -1; return out; }
  const fill = (e: { def: string; x: number; z: number; rot: number }, v: number): void => { const f = footprint(getDef(e.def), e.rot); for (let z = 0; z < f.d; z++) for (let x = 0; x < f.w; x++) if (inGrid(e.x + x, e.z + z)) out[cellIndex(e.x + x, e.z + z)] = clamp(v, 0, 1); };
  if (id === 'access') {
    const d = new Int16Array(CELLS).fill(-1), q: number[] = []; for (const gate of V.gates) for (const i of gate.entry) if (d[i]! < 0) { d[i] = 0; q.push(i); }
    for (let k = 0; k < q.length; k++) { const i = q[k]!, x = i % GRID_W, z = Math.floor(i / GRID_W); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= GRID_W || nz >= GRID_H) continue; const n = cellIndex(nx, nz); if (d[n]! < 0 && W.walkableGround(nx, nz)) { d[n] = d[i]! + 1; q.push(n); } } }
    const near = (n: number): number => (n < 0 ? 0 : clamp(1 - n / 60, 0.12, 1)); for (let i = 0; i < CELLS; i++) if (W.walkableGround(i % GRID_W, Math.floor(i / GRID_W))) out[i] = near(d[i]!);
    for (const e of W.entities.values()) { const def = getDef(e.def); if ('doors' in def && def.doors.length) fill(e, Math.max(...doorCells(def, e.x, e.z, e.rot).map((c) => (inGrid(c.x, c.z) ? near(d[cellIndex(c.x, c.z)]!) : 0)))); } return out;
  }
  for (const b of g.economy.businesses.values()) { const e = W.entities.get(b.id); if (!e) continue; if (id === 'profit') { const scale = Math.max(60, b.stats.operating * 6); fill(e, 0.5 + g.economy.net(b) / scale / 2); } else fill(e, clamp(b.demand / 14, 0, 1) * 0.6 + clamp((b.rating - 2) / 3, 0, 1) * 0.4); }
  return out;
}
