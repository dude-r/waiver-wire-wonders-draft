import { CELL } from '../core/constants';
import { clamp } from '../core/rng';
import { getDef, isBuilding } from '../data/catalog';
import type { BusinessStats, DimensionId } from '../data/types';
import type { Entity } from '../world/world';
import { isOpen } from './clock';

export type PricePolicy = 0.8 | 1 | 1.25;
export type StaffPolicy = 0.75 | 1 | 1.3;

export interface Business {
  id: number;
  def: string;
  stats: BusinessStats;
  level: number;
  price: PricePolicy;
  staff: StaffPolicy;
  /** Visual and service condition, 0..1. Falls with use, restored by maintenance. */
  condition: number;
  /** 0..5 stars, smoothed over recent customers. */
  rating: number;
  revenueToday: number; costToday: number; customersToday: number; turnedAway: number;
  revenueTotal: number; customersTotal: number;
  /** Net result of the last seven closed days. */
  history: number[];
  /** Word of mouth per home dimension, 0..1. */
  fame: Partial<Record<DimensionId, number>>;
  /** Exponentially smoothed arrivals per minute. */
  demand: number;
  inside: number;
  queue: number[];
}

export interface DayReport { day: number; revenue: number; operating: number; maintenance: number; gateway: number; net: number; visitors: number }

/** Credits, ledgers and business operation. Income only ever comes from `sell`, called by visiting customers. */
export class Economy {
  credits = 25000;
  unlimited = false;
  readonly businesses = new Map<number, Business>();
  readonly reports: DayReport[] = [];
  today: DayReport = this.blank(1);
  /** Rolling per-minute income used by the HUD. */
  incomeRate = 0;
  private window = 0; private windowT = 0;

  private blank(day: number): DayReport { return { day, revenue: 0, operating: 0, maintenance: 0, gateway: 0, net: 0, visitors: 0 }; }

  canAfford(n: number): boolean { return this.unlimited || this.credits >= n; }
  spend(n: number): boolean { if (!this.canAfford(n)) return false; if (!this.unlimited) this.credits -= n; return true; }
  refund(n: number): void { if (!this.unlimited) this.credits += n; }

  register(e: Entity): void {
    const def = getDef(e.def);
    if (!isBuilding(def) || !def.business) return;
    const prev = this.businesses.get(e.id);
    if (prev) { prev.level = e.level; return; }
    this.businesses.set(e.id, { id: e.id, def: e.def, stats: def.business, level: e.level, price: 1, staff: 1, condition: 1, rating: 3.2, revenueToday: 0, costToday: 0, customersToday: 0, turnedAway: 0, revenueTotal: 0, customersTotal: 0, history: [], fame: {}, demand: 0, inside: 0, queue: [] });
  }

  capacity(b: Business): number { return Math.round(b.stats.capacity * (1 + (b.level - 1) * 0.4)); }
  ticket(b: Business): number { return b.stats.transaction * b.price * (1 + (b.level - 1) * 0.18); }
  /** Credits per in-game hour. */
  hourlyCost(b: Business, hour: number): number { return b.stats.operating * b.staff * (1 + (b.level - 1) * 0.3) * (isOpen(b.stats.hours, hour) ? 1 : 0.2); }
  maintenance(b: Business): number { return b.stats.operating * 0.12 * (1 + (b.level - 1) * 0.3); }
  quality(b: Business): number { return clamp(b.stats.quality + (b.level - 1) * 0.07 + (b.staff - 1) * 0.28 + (b.condition - 0.8) * 0.3, 0.1, 1); }
  net(b: Business): number { return b.revenueToday - b.costToday; }

  sell(b: Business, amount: number): void {
    b.revenueToday += amount; b.revenueTotal += amount; b.customersToday++; b.customersTotal++;
    b.condition = Math.max(0.35, b.condition - 0.0006);
    this.today.revenue += amount; this.window += amount;
    if (!this.unlimited) this.credits += amount;
  }

  rate(b: Business, stars: number, home: DimensionId): void {
    b.rating += (stars - b.rating) * 0.05;
    const f = b.fame[home] ?? 0.2;
    b.fame[home] = clamp(f + (stars / 5 - 0.6) * 0.035, 0, 1);
  }

  step(dt: number, hours: number, hour: number, gateways: number, population: number): void {
    let op = 0, mt = 0;
    for (const b of this.businesses.values()) {
      const c = this.hourlyCost(b, hour) * hours, m = this.maintenance(b) * hours;
      op += c; mt += m; b.costToday += c + m;
      b.condition = Math.min(1, b.condition + hours * 0.02);
      b.demand *= Math.exp(-dt / 60);
      for (const k of Object.keys(b.fame) as DimensionId[]) b.fame[k]! += (0.2 - b.fame[k]!) * hours * 0.004;
    }
    const gate = (18 * gateways + population * 0.35) * hours;
    this.today.operating += op; this.today.maintenance += mt; this.today.gateway += gate;
    if (!this.unlimited) this.credits -= op + mt + gate;
    this.windowT += dt; this.window -= op + mt + gate;
    if (this.windowT >= 10) { this.incomeRate = this.incomeRate * 0.6 + (this.window / this.windowT) * 60 * 0.4; this.window = 0; this.windowT = 0; }
  }

  closeDay(day: number): DayReport {
    const r = this.today; r.net = r.revenue - r.operating - r.maintenance - r.gateway;
    this.reports.push(r); if (this.reports.length > 14) this.reports.shift();
    for (const b of this.businesses.values()) { b.history.push(Math.round(this.net(b))); if (b.history.length > 7) b.history.shift(); b.revenueToday = b.costToday = b.customersToday = b.turnedAway = 0; }
    this.today = this.blank(day); return r;
  }
}
export const cellCenter = (c: number): number => (c + 0.5) * CELL;
