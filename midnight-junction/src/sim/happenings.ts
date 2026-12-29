import { CELLS, GRID_W } from '../core/constants';
import type { DimensionId } from '../data/types';
import { getDef } from '../data/catalog';
import { dimName } from '../data/thoughts';
import { entityCenter } from '../world/world';
import type { Game } from './game';

export interface JournalEntry { day: number; time: string; text: string; x: number; z: number }

/**
 * Two jobs: start small in-world events, and notice patterns nobody scripted.
 * Discoveries are read from simulation statistics, never invented.
 */
export class Happenings {
  readonly journal: JournalEntry[] = [];
  private nextEvent = 70; private scan = 25; private readonly seen = new Map<string, number>();
  surgeLeft = 0;

  reset(): void { this.journal.length = 0; this.nextEvent = 70; this.scan = 25; this.seen.clear(); this.surgeLeft = 0; }

  record(g: Game, text: string, x: number, z: number, notify = true): void {
    const e = { day: g.clock.day, time: g.clock.label, text, x, z }; this.journal.unshift(e); if (this.journal.length > 24) this.journal.pop(); if (notify) g.events.emit('discovery', e);
  }

  step(g: Game, dt: number): void {
    if (this.surgeLeft > 0 && (this.surgeLeft -= dt) <= 0) g.visitors.surge = 1;
    if ((this.nextEvent -= dt) <= 0) { this.nextEvent = g.rng.range(90, 200); this.trigger(g); }
    if ((this.scan -= dt) <= 0) { this.scan = 12; this.observe(g); }
  }

  trigger(g: Game, kind?: 'busker' | 'surge'): void {
    const k = kind ?? (g.rng.chance(0.6) && g.weather.rain < 0.5 ? 'busker' : 'surge');
    if (g.visitors.list.length < 15) return;
    if (k === 'busker') { const p = g.visitors.startBusker(); if (p) this.record(g, `${p.label} is drawing a crowd`, p.x, p.z); }
    else { const gate = g.rng.pick(g.visitors.gates); g.visitors.surge = 2.6; this.surgeLeft = 55; g.events.emit('surge', gate); this.record(g, `The ${gate.home === 'neo' ? 'Neo Tokyo' : 'Origin'} gateway is running hot. A surge of visitors is arriving`, gate.steps.x, gate.steps.z); }
  }

  private once(g: Game, key: string, cooldown: number): boolean { const t = this.seen.get(key) ?? -1e9; if (g.time - t < cooldown) return false; this.seen.set(key, g.time); return true; }

  private observe(g: Game): void {
    const V = g.visitors;
    // A business loved by people from somewhere else.
    for (const b of g.economy.businesses.values()) {
      const e = g.world.entities.get(b.id); if (!e || b.customersTotal < 20) continue; const def = getDef(b.def), c = entityCenter(def, e.x, e.z, e.rot);
      for (const d of Object.keys(b.fame) as DimensionId[]) if (d !== def.dimension && b.fame[d]! > 0.5 && g.unlocked.has(d) && this.once(g, `fame${b.id}${d}`, 1500)) { this.record(g, `${def.name} has become a favourite with visitors from ${dimName[d]}`, c.x, c.z); return; }
      if (b.queue.length >= 8 && this.once(g, `queue${b.id}`, 600)) { this.record(g, `The line outside ${def.name} now runs along the street`, c.x, c.z); return; }
    }
    // The busiest corner that is not next to the gateway.
    let hot = -1, hv = 0, jam = -1, jv = 0;
    for (let i = 0; i < CELLS; i++) { const z = Math.floor(i / GRID_W); if (z > 4 && V.traffic[i]! > hv) { hv = V.traffic[i]!; hot = i; } const c = Math.max(g.nav.congestion[i]!, g.nav.congestion[CELLS + i]!); if (c > jv) { jv = c; jam = i; } }
    const pos = (i: number): [number, number] => [g.nav.nodeX(i), g.nav.nodeZ(i)];
    if (jam >= 0 && jv > 6.5 && this.once(g, `jam${Math.floor((jam % GRID_W) / 4)}:${Math.floor(jam / GRID_W / 4)}`, 500)) { this.record(g, `Foot traffic is backing up near ${this.nearName(g, jam)}. A second route would help`, ...pos(jam)); return; }
    if (hot >= 0 && hv > 1.6 && this.once(g, `hot${Math.floor((hot % GRID_W) / 3)}:${Math.floor(hot / GRID_W / 3)}`, 1200)) { this.record(g, `The corner by ${this.nearName(g, hot)} has become a gathering place`, ...pos(hot)); return; }
    // An elevated walkway people actually chose.
    let up = 0, un = -1; for (let i = CELLS; i < CELLS * 2; i++) if (V.traffic[i]! > up) { up = V.traffic[i]!; un = i; }
    if (up > 0.35) { g.bridgeUsed = true; if (this.once(g, 'bridge', 2400)) this.record(g, 'Visitors are choosing the elevated walkway over the street below', ...pos(un)); }
  }

  private nearName(g: Game, cell: number): string {
    const x = g.nav.nodeX(cell), z = g.nav.nodeZ(cell); let best = 'the plaza', bd = 60;
    for (const e of g.world.entities.values()) { const def = getDef(e.def); if (!('doors' in def) && def.beauty < 2) continue; const c = entityCenter(def, e.x, e.z, e.rot), d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; best = 'doors' in def ? def.name : `the ${def.name.toLowerCase()}`; } }
    return best;
  }
}
