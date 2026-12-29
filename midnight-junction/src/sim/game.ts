import { CELLS, GRID_W, SIM_DT, cellIndex, inGrid } from '../core/constants';
import { Emitter } from '../core/emitter';
import { Rng } from '../core/rng';
import { DECK_PRICE, LAWN_PRICE, PARCEL_BASE_PRICE, PATHS, getDef, isBuilding } from '../data/catalog';
import type { DimensionId, PlaceDef } from '../data/types';
import { Navigation } from '../world/navigation';
import { type Entity, Path, type Verdict, World } from '../world/world';
import { Clock } from './clock';
import { type Business, type DayReport, Economy } from './economy';
import { Happenings, type JournalEntry } from './happenings';
import { Progression } from './progression';
import { type GateInfo, Visitors } from './visitors';
import { Weather } from './weather';

export type Mode = 'career' | 'sandbox' | 'showcase';
export interface Notice { tone: 'info' | 'goal' | 'level' | 'warn'; title: string; text?: string }
export interface GameEvents { notice: Notice; discovery: JournalEntry; day: DayReport; gateway: Entity; surge: GateInfo; sale: { x: number; z: number; amount: number }; built: { e: Entity; def: PlaceDef }; demolished: Entity; expanded: number; money: undefined; reset: undefined }

interface Undo { label: string; run: () => void }

/** Headless game model. Rendering, UI and audio observe it but it never imports them. */
export class Game {
  readonly events = new Emitter<GameEvents>();
  readonly rng = new Rng(20261);
  readonly world = new World();
  readonly nav = new Navigation(this.world);
  readonly clock = new Clock();
  readonly weather = new Weather();
  readonly economy = new Economy();
  readonly visitors = new Visitors(this.world, this.nav, this.economy, this.clock, this.weather, this.rng);
  readonly progression = new Progression();
  readonly happenings = new Happenings();
  readonly unlocked = new Set<DimensionId>(['origin']);
  /** Items taken off the map but kept: definition id and level. */
  storage: { def: string; level: number }[] = [];
  stats = { paved: 0, served: 0, decor: 0, parcels: 0, upgrades: 0 };
  bridgeUsed = false;
  mode: Mode = 'career';
  speed = 1; paused = false;
  /** Total simulated seconds. */
  time = 0;
  reputation = 40;
  private acc = 0; private undoStack: Undo[] = [];
  /** Interpolation factor between the previous and current simulation step. */
  alpha = 0;

  constructor() {
    this.visitors.onSale = (v, b, amount) => { this.stats.served++; this.progression.gain(this, 1 + b.level * 0.5); this.events.emit('sale', { x: v.x, z: v.z, amount }); };
    this.visitors.onDepart = (v) => { if (v.happy > 0.6) this.progression.gain(this, 1); };
  }

  get sandbox(): boolean { return this.mode === 'sandbox'; }

  reset(mode: Mode): void {
    this.mode = mode; this.world.clear(); this.visitors.reset(); this.happenings.reset(); this.economy.businesses.clear(); this.economy.reports.length = 0; this.economy.today = { day: 1, revenue: 0, operating: 0, maintenance: 0, gateway: 0, net: 0, visitors: 0 }; this.economy.incomeRate = 0;
    this.economy.credits = mode === 'showcase' ? 180000 : 25000; this.economy.unlimited = mode === 'sandbox'; this.unlocked.clear(); this.unlocked.add('origin'); if (mode === 'sandbox') this.unlocked.add('neo');
    this.progression.level = mode === 'career' ? 1 : mode === 'sandbox' ? 10 : 8; this.progression.xp = 0; this.progression.completed.clear(); this.progression.collection.clear(); this.storage = []; this.stats = { paved: 0, served: 0, decor: 0, parcels: 0, upgrades: 0 }; this.bridgeUsed = false;
    this.clock.day = 1; this.clock.hour = 18.6; this.weather.locked = false; this.weather.set('light', true); this.time = 0; this.reputation = 40; this.speed = 1; this.paused = false; this.undoStack.length = 0; this.acc = 0;
    this.world.owned[2] = 1; if (mode === 'sandbox') this.world.owned.fill(1); this.world.version++;
    this.visitors.syncGates();
  }

  // ---- loop -------------------------------------------------------------------------------------------------------
  update(realDt: number): void {
    if (this.paused) { this.alpha = 1; return; }
    this.acc += Math.min(realDt, 0.25) * this.speed; let n = 0;
    while (this.acc >= SIM_DT && n < 12) { this.step(SIM_DT); this.acc -= SIM_DT; n++; }
    if (n === 12) this.acc = 0; this.alpha = this.acc / SIM_DT;
  }
  step(dt: number): void {
    this.time += dt; const { hours, newDay } = this.clock.step(dt);
    this.weather.step(dt, this.rng); this.visitors.step(dt, this.time);
    this.economy.step(dt, hours, this.clock.hour, this.visitors.gates.length, this.visitors.list.length); this.economy.today.visitors = this.visitors.arrivals;
    this.happenings.step(this, dt); this.progression.step(this, dt);
    let stars = 0, n = 0; for (const b of this.economy.businesses.values()) { stars += b.rating; n++; }
    const goal = 100 * (this.visitors.farewell * 0.55 + (n ? stars / n / 5 : 0.3) * 0.25 + Math.min(1, n / 14) * 0.12 + Math.min(1, this.visitors.beautyTotal / 90) * 0.08); this.reputation += (goal - this.reputation) * dt * 0.012;
    if (newDay) this.events.emit('day', this.economy.closeDay(this.clock.day));
  }

  // ---- catalog rules ----------------------------------------------------------------------------------------------
  lockReason(def: PlaceDef): string | null {
    if (this.sandbox) return null; if (def.dimension !== 'origin' && !this.unlocked.has(def.dimension) && def.category !== 'gateway') return 'Needs the Neo Tokyo Gateway';
    if (def.unlockLevel > this.progression.level) return `Unlocks at level ${def.unlockLevel}`; if (def.category === 'gateway' && this.unlocked.has(def.dimension) && [...this.world.entities.values()].some((e) => e.def === def.id)) return 'Already open'; return null;
  }
  connectedBusinesses(): number { let n = 0; for (const b of this.economy.businesses.values()) { const e = this.world.entities.get(b.id); if (e && this.world.isConnected(e)) n++; } return n; }
  parcelPrice(): number { let n = 0; for (const o of this.world.owned) n += o; return Math.round((PARCEL_BASE_PRICE * 1.45 ** (n - 1)) / 500) * 500; }

  // ---- construction -----------------------------------------------------------------------------------------------
  private pushUndo(label: string, run: () => void): void { this.undoStack.push({ label, run }); if (this.undoStack.length > 30) this.undoStack.shift(); }
  get undoLabel(): string | null { return this.undoStack.at(-1)?.label ?? null; }
  undo(): string | null { const u = this.undoStack.pop(); if (!u) return null; u.run(); this.events.emit('money', undefined); return u.label; }

  place(defId: string, x: number, z: number, rot: number, fromStorage = -1): Verdict & { e?: Entity } {
    const def = getDef(defId), lock = this.lockReason(def), v = this.world.check(def, x, z, rot); if (lock && fromStorage < 0) return { ok: false, reason: lock }; if (!v.ok) return v;
    const stored = this.storage[fromStorage]; if (!stored && !this.economy.spend(def.price)) return { ok: false, reason: 'Not enough credits' };
    if (stored) this.storage.splice(fromStorage, 1);
    const e = this.world.add(defId, x, z, rot, stored?.level ?? 1); this.economy.register(e); this.visitors.syncGates(); if (!stored) this.progression.gain(this, Math.round(6 + def.price / 160)); this.progression.collection.add(defId); if (!isBuilding(def)) this.stats.decor++;
    this.pushUndo(`Placed ${def.name}`, () => { if (!this.world.entities.has(e.id)) return; this.drop(e.id); if (stored) this.storage.push(stored); else this.economy.refund(def.price); if (def.category === 'gateway') this.unlocked.delete(def.dimension); });
    if (def.category === 'gateway') { this.unlocked.add(def.dimension); this.events.emit('gateway', e); }
    this.events.emit('built', { e, def }); this.events.emit('money', undefined); return { ...v, e };
  }

  private drop(id: number): Entity | undefined { this.visitors.evacuate(id); const e = this.world.remove(id); this.visitors.syncGates(); return e; }

  /** Demolish for a partial refund. Undo restores the building with its ledger. */
  demolish(id: number): number {
    const e = this.world.entities.get(id); if (!e) return 0; const def = getDef(e.def); if (def.category === 'gateway' && !this.sandbox) return 0;
    const back = Math.round(def.price * 0.6), biz = this.economy.businesses.get(id); this.drop(id); this.economy.businesses.delete(id); this.economy.refund(back);
    this.pushUndo(`Demolished ${def.name}`, () => { if (!this.world.check(def, e.x, e.z, e.rot).ok) return; this.economy.credits -= this.economy.unlimited ? 0 : back; this.world.add(e.def, e.x, e.z, e.rot, e.level, e.id); if (biz) { biz.inside = 0; biz.queue = []; this.economy.businesses.set(e.id, biz); } this.visitors.syncGates(); });
    this.events.emit('demolished', e); this.events.emit('money', undefined); return back;
  }
  store(id: number): boolean {
    const e = this.world.entities.get(id); if (!e || getDef(e.def).category === 'gateway') return false; const biz = this.economy.businesses.get(id), item = { def: e.def, level: e.level }; this.drop(id); this.economy.businesses.delete(id); this.storage.push(item);
    this.pushUndo(`Stored ${getDef(e.def).name}`, () => { const k = this.storage.indexOf(item); if (k < 0 || !this.world.check(getDef(e.def), e.x, e.z, e.rot).ok) return; this.storage.splice(k, 1); this.world.add(e.def, e.x, e.z, e.rot, e.level, e.id); if (biz) { biz.inside = 0; biz.queue = []; this.economy.businesses.set(e.id, biz); } this.visitors.syncGates(); });
    this.events.emit('demolished', e); return true;
  }
  move(id: number, x: number, z: number, rot: number): Verdict {
    const e = this.world.entities.get(id); if (!e) return { ok: false }; const def = getDef(e.def), v = this.world.check(def, x, z, rot, id); if (!v.ok) return v; const old = { x: e.x, z: e.z, rot: e.rot };
    const go = (p: typeof old): void => { const biz = this.economy.businesses.get(id); this.drop(id); this.world.add(e.def, p.x, p.z, p.rot, e.level, id); if (biz) { biz.inside = 0; biz.queue = []; } this.visitors.syncGates(); };
    go({ x, z, rot }); this.pushUndo(`Moved ${def.name}`, () => { if (this.world.entities.has(id) && this.world.check(def, old.x, old.z, old.rot, id).ok) go(old); }); this.events.emit('built', { e: this.world.entities.get(id)!, def }); return v;
  }
  upgradeCost(b: Business): number { return b.level >= 3 ? 0 : Math.round((getDef(b.def).price * (b.level === 1 ? 0.7 : 1.1)) / 100) * 100; }
  upgrade(id: number): Verdict {
    const b = this.economy.businesses.get(id), e = this.world.entities.get(id); if (!b || !e || b.level >= 3) return { ok: false, reason: 'Fully upgraded' }; const need = b.level + 1; if (this.progression.level < need && !this.sandbox) return { ok: false, reason: `Needs level ${need}` }; const cost = this.upgradeCost(b); if (!this.economy.spend(cost)) return { ok: false, reason: 'Not enough credits' };
    this.visitors.evacuate(id); b.level++; b.condition = 1; this.world.setLevel(id, b.level); this.stats.upgrades++; this.progression.gain(this, Math.round(cost / 120)); this.undoStack.length = 0; this.events.emit('built', { e, def: getDef(e.def) }); this.events.emit('money', undefined); return { ok: true };
  }

  pathPrice(kind: number): number { return kind === Path.Lawn ? LAWN_PRICE : (PATHS.find((p) => p.id === kind)?.price ?? 0); }
  /** Pave (or clear, with kind 0) a list of cells as one undoable stroke. */
  pave(cells: { x: number; z: number }[], kind: number): Verdict & { count: number; cost: number } {
    const ok = cells.filter((c) => inGrid(c.x, c.z) && this.world.canPave(c.x, c.z, kind).ok); const seen = new Set<number>(), list = ok.map((c) => cellIndex(c.x, c.z)).filter((i) => !seen.has(i) && (seen.add(i), true)); if (!list.length) return { ok: false, reason: cells[0] ? this.world.canPave(cells[0].x, cells[0].z, kind).reason : undefined, count: 0, cost: 0 };
    const cost = kind ? list.length * this.pathPrice(kind) : 0; if (!this.economy.spend(cost)) return { ok: false, reason: 'Not enough credits', count: 0, cost }; const old = list.map((i) => ({ i, v: this.world.path[i]! })); this.world.setPaths(list.map((i) => ({ i, v: kind }))); if (kind && kind !== Path.Lawn) this.stats.paved += list.length;
    this.pushUndo(kind ? 'Paving' : 'Cleared paving', () => { this.world.setPaths(old); this.economy.refund(cost); }); this.events.emit('money', undefined); return { ok: true, count: list.length, cost };
  }
  buildDeck(cells: { x: number; z: number }[], on: boolean): Verdict & { count: number; cost: number } {
    const list = [...new Set(cells.filter((c) => inGrid(c.x, c.z) && this.world.canDeck(c.x, c.z, on).ok).map((c) => cellIndex(c.x, c.z)))]; if (!list.length) return { ok: false, reason: cells[0] ? this.world.canDeck(cells[0].x, cells[0].z, on).reason : undefined, count: 0, cost: 0 }; const cost = on ? list.length * DECK_PRICE : 0; if (!this.economy.spend(cost)) return { ok: false, reason: 'Not enough credits', count: 0, cost };
    if (!on) for (const v of this.visitors.list) if (v.upper || v.link) { const i = cellIndex(Math.floor(v.x / 4), Math.floor(v.z / 4)); if (list.includes(i)) { const m = this.nav.nearest(v.x, v.z, 12); if (m >= 0) { v.x = v.px = this.nav.nodeX(m); v.z = v.pz = this.nav.nodeZ(m); } v.upper = false; v.y = v.py = 0; v.link = null; } }
    this.world.setDecks(list.map((i) => ({ i, v: on ? 1 : 0 }))); this.pushUndo(on ? 'Walkway' : 'Removed walkway', () => { this.world.setDecks(list.map((i) => ({ i, v: on ? 0 : 1 }))); this.economy.refund(cost); }); this.events.emit('money', undefined); return { ok: true, count: list.length, cost };
  }
  expand(parcel: number): Verdict {
    if (!this.world.canExpand(parcel)) return { ok: false, reason: this.world.owned[parcel] ? 'You own this' : 'Must touch land you own' }; if (!this.economy.spend(this.parcelPrice())) return { ok: false, reason: 'Not enough credits' }; this.world.setOwned(parcel, true); this.stats.parcels++; this.progression.gain(this, 60); this.undoStack.length = 0; this.events.emit('expanded', parcel); this.events.emit('money', undefined); return { ok: true };
  }
  /** Path cells the visitor simulation can currently use. */
  pavedCells(): number { let n = 0; for (let i = 0; i < CELLS; i++) if (this.world.walkableGround(i % GRID_W, Math.floor(i / GRID_W))) n++; return n; }
}
