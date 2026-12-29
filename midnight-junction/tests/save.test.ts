import { describe, expect, it } from 'vitest';
import { SaveSlots, type Store, offlineEarnings, pack, restore, serialize, unpack } from '../src/save/save';
import { Game } from '../src/sim/game';
import { buildShowcase } from '../src/sim/showcase';

const mem = (): Store & { m: Map<string, string> } => { const m = new Map<string, string>(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };
const city = (): Game => { const g = new Game(); g.reset('showcase'); buildShowcase(g); g.visitors.populate(120); for (let i = 0; i < 300; i++) g.step(0.1); return g; };

describe('saves', () => {
  it('round-trips a whole district', () => {
    const g = city(); const id = [...g.economy.businesses.keys()][0]!; g.economy.businesses.get(id)!.price = 1.25; g.store([...g.world.entities.values()].find((e) => e.def === 'coffee')!.id);
    const h = new Game(), r = restore(h, unpack(pack(serialize(g, 'Test')))); expect(r.skipped).toBe(0); expect([...h.world.path]).toEqual([...g.world.path]); expect([...h.world.deck]).toEqual([...g.world.deck]); expect([...h.world.owned]).toEqual([...g.world.owned]);
    const key = (q: Game): string => [...q.world.entities.values()].map((e) => `${e.id}:${e.def}:${e.x}:${e.z}:${e.rot}:${e.level}`).sort().join('|'); expect(key(h)).toBe(key(g)); expect(h.economy.credits).toBeCloseTo(g.economy.credits, 5); expect(h.economy.businesses.get(id)!.price).toBe(1.25); expect(h.storage).toEqual(g.storage); expect(h.clock.hour).toBeCloseTo(g.clock.hour, 6); expect(h.unlocked.has('neo')).toBe(true); expect(h.progression.level).toBe(g.progression.level);
    for (let i = 0; i < 100; i++) h.step(0.1); expect(h.visitors.list.length).toBeGreaterThan(50);
  });
  it('rejects damage and recovers from the backup', () => {
    const s = mem(), slots = new SaveSlots(s), g = city(); slots.write('1', serialize(g, 'First')); slots.write('1', serialize(g, 'Second')); expect(slots.read('1')!.data.meta.name).toBe('Second');
    s.m.set('mj.slot.1', s.m.get('mj.slot.1')!.replace('"credits":', '"credits":9')); const r = slots.read('1')!; expect(r.recovered).toBe(true); expect(r.data.meta.name).toBe('First');
    slots.write('1', serialize(g, 'Third')); s.m.set('mj.slot.1', 'garbage'); expect(slots.read('1')!.data.meta.name).toBe('First'); s.m.set('mj.slot.1.bak', 'garbage'); expect(() => slots.read('1')).toThrow(); expect(slots.meta('1')).toBe('damaged'); expect(() => unpack('hello')).toThrow(/not a Midnight/);
  });
  it('skips unknown structures and migrates version 1', () => {
    const d = JSON.parse(JSON.stringify(serialize(city(), 'Old'))); d.version = 1; delete d.journal; delete d.weather.wet; d.entities.push([9999, 'removed-building', 3, 3, 0, 1]); d.entities.push([9998, 'coffee', 500, 3, 0, 1]);
    const text = JSON.stringify(d); let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); } const g = new Game(), data = unpack(`MJ1.${(h >>> 0).toString(16).padStart(8, '0')}.${text}`); expect(restore(g, data).skipped).toBe(2); expect(g.weather.wet).toBe(0.6);
  });
  it('caps offline earnings and never charges for time away', () => {
    const d = serialize(city(), 'x', undefined, 0); d.meta.mode = 'career'; d.economy.reports = [{ day: 1, revenue: 0, operating: 0, maintenance: 0, gateway: 0, net: 1000, visitors: 0 }]; const H = 3.6e6; expect(offlineEarnings(d, 2 * H, 8).credits).toBe(1000); expect(offlineEarnings(d, 200 * H, 8).credits).toBe(offlineEarnings(d, 8 * H, 8).credits); expect(offlineEarnings(d, 2 * H, 0).credits).toBe(0); d.economy.reports[0]!.net = -500; expect(offlineEarnings(d, 5 * H, 8).credits).toBe(0);
  });
});
