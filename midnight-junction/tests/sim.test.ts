import { describe, expect, it } from 'vitest';
import { CELLS, cellIndex } from '../src/core/constants';
import { getDef } from '../src/data/catalog';
import { Game } from '../src/sim/game';
import { buildShowcase } from '../src/sim/showcase';
import { Act } from '../src/sim/visitors';
import { doorCells } from '../src/world/world';

const run = (g: Game, seconds: number): void => { for (let i = 0; i < seconds * 10; i++) g.step(0.1); };
const line = (x: number, z0: number, z1: number): { x: number; z: number }[] => Array.from({ length: z1 - z0 + 1 }, (_, i) => ({ x, z: z0 + i }));
const starter = (): Game => {
  const g = new Game(); g.reset('career');
  g.pave([...line(39, 2, 12), ...line(40, 2, 12)], 1);
  const r = g.place('coffee', 41, 5, 3); expect(r.ok, r.reason).toBe(true); expect(r.warning).toBeUndefined();
  return g;
};

describe('construction', () => {
  it('charges, refunds and undoes', () => {
    const g = new Game(); g.reset('career'); const c0 = g.economy.credits;
    expect(g.pave(line(39, 2, 5), 1)).toMatchObject({ ok: true, count: 4, cost: 48 }); expect(g.economy.credits).toBe(c0 - 48);
    g.undo(); expect(g.economy.credits).toBe(c0); expect(g.world.path[cellIndex(39, 3)]).toBe(0);
    const r = g.place('convenience', 34, 4, 0); expect(r.ok).toBe(true); expect(r.warning).toMatch(/Entrance/); g.demolish(r.e!.id); expect(g.world.entities.size).toBe(0); expect(g.economy.credits).toBe(c0 - 3200 + 1920);
    g.undo(); expect(g.world.entities.size).toBe(1); expect(g.economy.credits).toBe(c0 - 3200);
  });
  it('rejects unowned land, overlaps, easement and locked items', () => {
    const g = new Game(); g.reset('career');
    expect(g.place('coffee', 10, 10, 0).reason).toMatch(/own/); expect(g.place('arcade', 34, 6, 0).reason).toMatch(/Neo Tokyo/); g.place('coffee', 34, 6, 0); expect(g.place('coffee', 35, 7, 0).reason).toMatch(/already/);
    g.reset('sandbox'); expect(g.place('coffee', 49, 10, 0).reason).toMatch(/easement/);
  });
  it('rotates doors with the building', () => {
    const def = getDef('coffee'); expect(doorCells(def, 10, 10, 0)).toEqual([{ x: 11, z: 13 }]); expect(doorCells(def, 10, 10, 1)).toEqual([{ x: 13, z: 11 }]); expect(doorCells(def, 10, 10, 2)).toEqual([{ x: 11, z: 9 }]); expect(doorCells(def, 10, 10, 3)).toEqual([{ x: 9, z: 11 }]);
    const wide = getDef('diner'); for (let r = 0; r < 4; r++) expect(doorCells(wide, 20, 20, r)).toHaveLength(2);
  });
  it('relocates and stores with ledger intact', () => {
    const g = starter(); run(g, 120); const e = [...g.world.entities.values()][0]!; const total = g.economy.businesses.get(e.id)!.revenueTotal; expect(total).toBeGreaterThan(0);
    expect(g.move(e.id, 41, 8, 3).ok).toBe(true); expect(g.economy.businesses.get(e.id)!.revenueTotal).toBe(total); run(g, 60); expect(g.store(e.id)).toBe(true); expect(g.storage).toHaveLength(1); run(g, 20); expect(g.place('coffee', 41, 3, 3, 0).ok).toBe(true); expect(g.storage).toHaveLength(0);
  });
});

describe('navigation', () => {
  it('updates when paths change and uses walkways', () => {
    const g = new Game(); g.reset('sandbox'); g.pave(line(39, 2, 8), 1); const far = cellIndex(39, 8); let f = g.nav.field('t', [far], 0)!; expect(f.dist[cellIndex(39, 0)]).toBeCloseTo(32, 0);
    g.pave([{ x: 39, z: 5 }], 0); f = g.nav.field('t', [far], 0)!; expect(f.dist[cellIndex(39, 2)]).toBe(Infinity);
    // Bridge the gap: stairs up at one side, down at the other.
    g.pave([...line(38, 2, 4), ...line(37, 2, 4), ...line(37, 8, 14), { x: 38, z: 8 }], 1); g.buildDeck([{ x: 36, z: 6 }, { x: 36, z: 5 }, { x: 36, z: 7 }], true);
    expect(g.place('stairs', 36, 2, 2).ok).toBe(true); f = g.nav.field('t2', [CELLS + cellIndex(36, 7)], 0)!; expect(Number.isFinite(f.dist[cellIndex(36, 1)]!)).toBe(true);
  });
});

describe('visitors and economy', () => {
  it('earns only from simulated sales and balances the ledger', () => {
    const g = starter(); const c0 = g.economy.credits; let sold = 0; g.events.on('sale', (s) => { sold += s.amount; }); const awards0 = g.progression.completed.size; run(g, 240);
    const t = g.economy.today; expect(sold).toBeGreaterThan(50); expect(t.revenue).toBeCloseTo(sold, 5); let awards = 0; void awards0; for (const id of g.progression.completed) awards += { path: 200, open: 300, serve25: 500, light: 300, three: 800, pop60: 1000 }[id] ?? 0;
    expect(g.economy.credits).toBeCloseTo(c0 + t.revenue - t.operating - t.maintenance - t.gateway + awards, 3);
  });
  it('keeps everyone on walkable ground and occupancy consistent', () => {
    const g = new Game(); g.reset('showcase'); buildShowcase(g); g.visitors.populate(260); run(g, 240); let off = 0;
    for (const v of g.visitors.list) if ([Act.Walking, Act.Deciding, Act.Chatting].includes(v.act) && !v.link && !g.nav.walkable(g.nav.nodeAt(v.x, v.z, v.upper))) off++;
    expect(off).toBeLessThan(4); expect(g.visitors.list.length).toBeGreaterThan(150);
    for (const b of g.economy.businesses.values()) { const inside = g.visitors.list.filter((v) => v.act === Act.Inside && v.goal?.kind === 'business' && v.goal.id === b.id).length; expect(b.inside).toBe(inside); expect(b.inside).toBeLessThanOrEqual(g.economy.capacity(b)); }
    expect(g.visitors.list.some((v) => v.upper)).toBe(true); for (const e of g.world.entities.values()) expect(g.world.isConnected(e), e.def).toBe(true);
  });
  it('nobody can shop at a building without an entrance path', () => {
    const g = new Game(); g.reset('career'); g.pave(line(39, 2, 6), 1); const r = g.place('coffee', 33, 8, 0); expect(r.warning).toBeTruthy(); run(g, 90); expect(g.economy.businesses.get(r.e!.id)!.customersTotal).toBe(0);
  });
});
