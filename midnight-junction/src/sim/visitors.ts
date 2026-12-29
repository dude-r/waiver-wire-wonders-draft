import { CELL, CELLS, DECK_Y, FORECOURT, GATE_FLOOR_Y, GATE_PORTAL_Z, GATE_X, GRID_W, cellIndex } from '../core/constants';
import { type Rng, clamp, damp, lerp } from '../core/rng';
import { Pose, type Spot } from '../arch/kit';
import { getModel } from '../arch/models';
import { getDef, isBuilding } from '../data/catalog';
import { dimension } from '../data/dimensions';
import { THOUGHTS, type Trigger, dimName } from '../data/thoughts';
import type { DimensionId, Tag } from '../data/types';
import { type FlowField, type Navigation, NODES } from '../world/navigation';
import { type Entity, type World, doorCells, entityCenter, rotateLocal } from '../world/world';
import { type Clock, isOpen } from './clock';
import type { Business, Economy } from './economy';
import type { Weather } from './weather';

export const enum Act { Arriving, Deciding, Walking, Queueing, Entering, Inside, Leaving, Seated, Watching, Chatting, Performing, Departing }
export const ACT_LABEL: Record<Act, string> = {
  [Act.Arriving]: 'Stepping through the gateway', [Act.Deciding]: 'Looking around', [Act.Walking]: 'Walking', [Act.Queueing]: 'Waiting in line', [Act.Entering]: 'Going in',
  [Act.Inside]: 'Inside', [Act.Leaving]: 'Coming out', [Act.Seated]: 'Resting', [Act.Watching]: 'Taking it in', [Act.Chatting]: 'Talking', [Act.Performing]: 'Performing', [Act.Departing]: 'Heading home',
};

/** The persistent part of a visitor. Regulars keep this between visits and across saves. */
export interface Person {
  name: string; home: DimensionId; seed: number;
  tastes: Record<Tag, number>;
  explorer: number; social: number; patience: number;
  visits: number; favorites: number[];
}

export type Goal =
  | { kind: 'business'; id: number; key: string }
  | { kind: 'decor'; id: number; key: string }
  | { kind: 'popup'; id: number; key: string }
  | { kind: 'explore'; node: number; key: string }
  | { kind: 'exit'; gate: number; key: string };

export interface Group { members: Visitor[]; goal: Goal | null; seq: number }

export interface Visitor {
  id: number; person: Person;
  x: number; y: number; z: number; px: number; py: number; pz: number; heading: number; pHeading: number;
  upper: boolean; act: Act; goal: Goal | null; goalSeq: number; group: Group | null;
  timer: number; wait: number; age: number; limit: number; speed: number; lane: number; moving: number;
  energy: number; hunger: number; happy: number; money: number; spent: number;
  visited: Map<number, number>; log: string[]; tips: Map<number, number>;
  thought: string; thoughtAge: number;
  pose: Pose; hidden: boolean; umbrella: boolean; hasUmbrella: boolean;
  spot: Spot | null; spotKey: string; wx: number; wz: number; wNode: number; wAge: number;
  link: { a: number; b: number; t: number } | null; sx: number; sz: number; gate: number; stuck: number;
}

/** Temporary attractions created by the event system, such as an impromptu performance. */
export interface Popup { id: number; kind: 'busker'; x: number; z: number; node: number; until: number; label: string }

export interface GateInfo { id: number; home: DimensionId; portal: { x: number; y: number; z: number }; steps: { x: number; z: number }; entry: number[]; yaw: number }

const OUT = (a: Act): boolean => a !== Act.Inside;
const NEVER = -1e9;

/** Autonomous agents: needs, choices, movement and spending. No rendering knowledge. */
export class Visitors {
  readonly list: Visitor[] = [];
  readonly regulars: Person[] = [];
  readonly popups: Popup[] = [];
  readonly traffic = new Float32Array(NODES);
  readonly mood = new Float32Array(CELLS);
  /** Occupants per spot, keyed `entity:spot`. */
  private taken = new Map<string, number>();
  private byId = new Map<number, Visitor>();
  private hash = new Map<number, Visitor[]>();
  private nextId = 1; private popupId = 1; private spawnAcc = 0; private tick = 0; private now = 0;
  private counts = new Uint16Array(NODES);
  private beauty = new Float32Array(CELLS); private beautyVersion = -1;
  gates: GateInfo[] = [];
  maxPopulation = 420;
  target = 0;
  surge = 1;
  arrivals = 0; departures = 0; satisfied = 0;
  /** Smoothed mood of people leaving. Feeds district reputation. */
  farewell = 0.6;
  onDepart: (v: Visitor) => void = () => {};
  onSale: (v: Visitor, b: Business, amount: number) => void = () => {};

  constructor(private world: World, private nav: Navigation, private eco: Economy, private clock: Clock, private weather: Weather, private rng: Rng) {}

  reset(): void {
    this.list.length = 0; this.byId.clear(); this.taken.clear(); this.popups.length = 0; this.regulars.length = 0; this.traffic.fill(0); this.mood.fill(0);
    this.nav.congestion.fill(0); this.arrivals = this.departures = this.satisfied = 0; this.farewell = 0.6; this.surge = 1; this.beautyVersion = -1;
  }
  /** Passengers off a train join the arrivals at the terminal, as far as the district has room. */
  board(n: number): void { if (this.list.length < this.target * 1.15 && this.list.length < this.maxPopulation) this.spawnAcc += n; }
  get(id: number): Visitor | undefined { return this.byId.get(id); }

  // ---- gateways ---------------------------------------------------------------------------------------------------
  syncGates(): void {
    const entry: number[] = [];
    for (let x = FORECOURT.x0 + 2; x <= FORECOURT.x1 - 2; x++) entry.push(cellIndex(x, 0));
    this.gates = [{ id: 0, home: 'origin', portal: { x: GATE_X, y: GATE_FLOOR_Y, z: GATE_PORTAL_Z }, steps: { x: GATE_X, z: 0.8 }, entry, yaw: 0 }];
    for (const e of this.world.entities.values()) {
      const def = getDef(e.def); if (def.category !== 'gateway' || !isBuilding(def)) continue;
      const c = entityCenter(def, e.x, e.z, e.rot), p = rotateLocal(0, -1.2, e.rot), s = rotateLocal(0, (def.d / 2) * CELL + 0.8, e.rot);
      const cells = doorCells(def, e.x, e.z, e.rot).filter((q) => this.world.walkableGround(q.x, q.z)).map((q) => cellIndex(q.x, q.z));
      if (cells.length) this.gates.push({ id: e.id, home: def.dimension, portal: { x: c.x + p.x, y: 1.5, z: c.z + p.z }, steps: { x: c.x + s.x, z: c.z + s.z }, entry: cells, yaw: (e.rot * Math.PI) / 2 });
    }
  }

  // ---- population -------------------------------------------------------------------------------------------------
  private newPerson(home: DimensionId): Person {
    const d = dimension(home), R = this.rng, tastes = {} as Record<Tag, number>;
    for (const k of Object.keys(d.tastes) as Tag[]) tastes[k] = clamp(d.tastes[k] + R.range(-0.35, 0.35), 0, 1);
    return { name: `${R.pick(d.first)} ${R.pick(d.last)}`, home, seed: Math.floor(R.next() * 1e6), tastes, explorer: R.next(), social: R.next(), patience: R.range(0.3, 1), visits: 0, favorites: [] };
  }

  private make(person: Person, gate: number): Visitor {
    const R = this.rng, d = dimension(person.home); person.visits++;
    const v: Visitor = {
      id: this.nextId++, person, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, heading: 0, pHeading: 0, upper: false, act: Act.Arriving, goal: null, goalSeq: 0, group: null,
      timer: 0, wait: 0, age: 0, limit: R.range(210, 520), speed: R.range(1.15, 1.75), lane: R.range(-1.35, 1.35), moving: 0,
      energy: R.range(0.7, 1), hunger: R.range(0.3, 0.9), happy: R.range(0.55, 0.75), money: Math.round(R.range(...d.budget)), spent: 0,
      visited: new Map(), log: [], tips: new Map(), thought: '', thoughtAge: 99, pose: Pose.Stand, hidden: false, umbrella: false, hasUmbrella: R.chance(0.68),
      spot: null, spotKey: '', wx: 0, wz: 0, wNode: -1, wAge: 99, link: null, sx: 0, sz: 0, gate, stuck: 0,
    };
    for (const f of person.favorites) v.tips.set(f, 0.5);
    this.list.push(v); this.byId.set(v.id, v); return v;
  }

  spawnGroup(gateIdx?: number): void {
    const R = this.rng; if (!this.gates.length) return;
    const g = this.gates[gateIdx ?? (this.gates.length > 1 && R.chance(0.45) ? R.int(1, this.gates.length - 1) : 0)]!;
    const n = R.pick([1, 1, 1, 2, 2, 2, 3, 4]); const group: Group | null = n > 1 ? { members: [], goal: null, seq: 0 } : null;
    for (let i = 0; i < n && this.list.length < this.maxPopulation; i++) {
      let person: Person | undefined;
      if (this.regulars.length > 8 && R.chance(0.3)) { const k = R.int(0, this.regulars.length - 1); if (this.regulars[k]!.home === g.home) person = this.regulars.splice(k, 1)[0]; }
      const v = this.make(person ?? this.newPerson(g.home), g.id);
      const side = R.range(-2.6, 2.6) + (i - n / 2) * 0.5, back = R.range(0, 1.5);
      v.sx = side * Math.cos(g.yaw); v.sz = -side * Math.sin(g.yaw);
      v.x = v.px = g.portal.x + v.sx - Math.sin(g.yaw) * back; v.z = v.pz = g.portal.z + v.sz - Math.cos(g.yaw) * back; v.y = v.py = g.portal.y; v.heading = v.pHeading = g.yaw;
      this.think(v, v.person.visits > 1 ? 'arriveBack' : 'arrive', undefined, 0.6);
      if (group) { v.group = group; group.members.push(v); v.speed = lerp(v.speed, group.members[0]!.speed, 0.85); }
      this.arrivals++;
    }
  }

  /** Fill the district as if it had been open for a while. Used by showcase and when loading a save. */
  populate(n: number): void {
    this.syncGates(); this.nav.sync();
    const nodes: number[] = []; for (let i = 0; i < NODES; i++) if (this.nav.walkable(i)) nodes.push(i);
    if (!nodes.length) return;
    const open = [...this.eco.businesses.values()].filter((b) => isOpen(b.stats.hours, this.clock.hour));
    const exit = this.exitField(this.gates[0]!);
    for (let k = 0; k < n && this.list.length < this.maxPopulation; k++) {
      const g = this.rng.pick(this.gates), v = this.make(this.newPerson(g.home), g.id); v.age = this.rng.range(0, v.limit * 0.7);
      const b = open.length && this.rng.chance(0.5) ? this.rng.pick(open) : null, e = b && this.world.entities.get(b.id);
      if (b && e && b.inside < this.eco.capacity(b) * 0.85) {
        const door = doorCells(getDef(e.def), e.x, e.z, e.rot)[0]!; v.x = v.px = (door.x + 0.5) * CELL; v.z = v.pz = (door.z + 0.5) * CELL;
        v.goal = this.businessGoal(b.id); this.goInside(v, b, e); v.timer *= this.rng.next(); continue;
      }
      let node = this.rng.pick(nodes); for (let t = 0; t < 12 && exit && !Number.isFinite(exit.dist[node]!); t++) node = this.rng.pick(nodes);
      v.x = v.px = this.nav.nodeX(node) + this.rng.range(-1.6, 1.6); v.z = v.pz = this.nav.nodeZ(node) + this.rng.range(-1.6, 1.6); v.upper = node >= CELLS; v.y = v.py = v.upper ? DECK_Y : 0;
      v.act = Act.Deciding; v.timer = this.rng.range(0, 6);
    }
  }

  // ---- thoughts ---------------------------------------------------------------------------------------------------
  think(v: Visitor, t: Trigger, place?: string, chance = 1, dim?: DimensionId): void {
    if (v.thoughtAge < 4 || (chance < 1 && !this.rng.chance(chance))) return;
    v.thought = this.rng.pick(THOUGHTS[t]).replace('{place}', place ?? 'that place').replace('{dim}', dim ? dimName[dim] : 'another place'); v.thoughtAge = 0;
  }
  private note(v: Visitor, s: string): void { v.log.push(s); if (v.log.length > 6) v.log.shift(); }

  // ---- goals ------------------------------------------------------------------------------------------------------
  private businessGoal(id: number): Goal { return { kind: 'business', id, key: `b${id}` }; }
  private exitField(g: GateInfo): FlowField | null { return this.nav.field(`x${g.id}`, g.entry, this.now); }

  private targets(goal: Goal): number[] {
    if (goal.kind === 'explore') return [goal.node];
    if (goal.kind === 'exit') return this.gates.find((g) => g.id === goal.gate)?.entry ?? this.gates[0]?.entry ?? [];
    if (goal.kind === 'popup') { const p = this.popups.find((q) => q.id === goal.id); return p ? [p.node] : []; }
    const e = this.world.entities.get(goal.id); if (!e) return [];
    const def = getDef(e.def);
    if (isBuilding(def)) return doorCells(def, e.x, e.z, e.rot).filter((c) => this.world.walkableGround(c.x, c.z)).map((c) => cellIndex(c.x, c.z));
    // Decor: any walkable cell on or around the footprint.
    const out: number[] = []; const r = e.rot % 2 ? { w: def.d, d: def.w } : { w: def.w, d: def.d };
    for (let z = e.z - 1; z <= e.z + r.d; z++) for (let x = e.x - 1; x <= e.x + r.w; x++) { const on = x >= e.x && z >= e.z && x < e.x + r.w && z < e.z + r.d; if ((on || (def as { blocks?: boolean }).blocks) && this.world.walkableGround(x, z)) out.push(cellIndex(x, z)); }
    return out;
  }
  private fieldFor(goal: Goal): FlowField | null { return this.nav.field(goal.key, this.targets(goal), this.now); }
  goalName(goal: Goal | null): string {
    if (!goal) return ''; if (goal.kind === 'explore') return 'somewhere new'; if (goal.kind === 'exit') return 'the gateway';
    if (goal.kind === 'popup') return this.popups.find((p) => p.id === goal.id)?.label ?? 'the music';
    const e = this.world.entities.get(goal.id); return e ? getDef(e.def).name : 'somewhere';
  }

  /** Utility of every reachable destination, then a soft choice among them. */
  private choose(v: Visitor): Goal {
    const node = this.nav.nodeAt(v.x, v.z, v.upper), p = v.person, night = this.clock.night, rain = this.weather.rain;
    const leave: Goal = { kind: 'exit', gate: v.gate, key: `x${v.gate}` };
    if (v.energy < 0.1 || v.happy < 0.16 || v.age > v.limit || v.money < 6) { this.think(v, v.happy < 0.3 ? 'unhappy' : v.money < 6 ? 'broke' : 'tired'); return leave; }
    const opts: { g: Goal; s: number }[] = [];
    let anyBusiness = false;
    for (const b of this.eco.businesses.values()) {
      const tick = this.eco.ticket(b); if (v.money < tick || !isOpen(b.stats.hours, this.clock.hour)) continue;
      const goal = this.businessGoal(b.id), f = this.fieldFor(goal); if (!f || !Number.isFinite(f.dist[node]!)) continue;
      anyBusiness = true;
      let s = 0, w = 0;
      for (const k in b.stats.tags) {
        const tag = k as Tag, t = b.stats.tags[tag]!, need = tag === 'food' ? 0.5 + v.hunger * 1.7 : tag === 'rest' ? 0.2 + (1 - v.energy) * 1.6 : tag === 'nightlife' ? 0.4 + night * 0.9 : 0.85;
        s += t * p.tastes[tag] * need; w += t;
      }
      s = s / Math.max(0.9, w) + this.eco.quality(b) * 0.35 + b.stats.night * night * 0.4;
      const seen = v.visited.get(b.id) ?? NEVER, fav = p.favorites.includes(b.id);
      s += seen === NEVER ? 0.1 + p.explorer * 0.28 : -0.65 * Math.exp(-(this.now - seen) / 140);
      s += (b.fame[p.home] ?? 0.2) * 0.35 + (v.tips.get(b.id) ?? 0) * 0.35 + (fav ? 0.18 : 0) + (b.rating - 3) * 0.07;
      s += rain * (0.22 * (1 - b.stats.exposure) - 0.5 * b.stats.exposure * (v.hasUmbrella ? 0.6 : 1));
      s -= (f.dist[node]! / 170) * (1.15 - p.explorer * 0.5) + (b.price - 1) * 0.9 + (b.queue.length / 14) * (1.5 - p.patience);
      if (b.inside >= this.eco.capacity(b)) s -= 0.22 * (1.6 - p.patience);
      opts.push({ g: goal, s });
    }
    for (const e of this.world.entities.values()) {
      const def = getDef(e.def); if (isBuilding(def) || !def.hangout) continue;
      const seat = def.id === 'bench' || def.id === 'bistro', stage = def.id === 'stage'; if (stage && !this.stageLive(e.id)) continue;
      if (seat && rain > 0.35) continue;
      const seen = v.visited.get(e.id) ?? NEVER;
      let s = (seat ? 0.15 + (1 - v.energy) * 0.95 : stage ? 0.75 + p.tastes.culture * 0.4 : 0.16 + def.beauty * 0.055 + p.tastes.culture * 0.15) - rain * 0.35 - (this.now - seen < 90 ? 0.8 : 0);
      // Crude distance first: skip building a field for hopeless options.
      const c = entityCenter(def, e.x, e.z, e.rot), d0 = Math.hypot(c.x - v.x, c.z - v.z); s -= d0 / 110; if (s < 0.05 || this.spotsUsed(e) >= (def.hangout ?? 1) + (stage ? 14 : 4)) continue;
      const goal: Goal = { kind: 'decor', id: e.id, key: `d${e.id}` }, f = this.fieldFor(goal); if (!f || !Number.isFinite(f.dist[node]!)) continue;
      opts.push({ g: goal, s });
    }
    for (const q of this.popups) { const goal: Goal = { kind: 'popup', id: q.id, key: `p${q.id}` }, d = Math.hypot(q.x - v.x, q.z - v.z); if (d < 75 && !v.visited.has(-q.id) && Number.isFinite(this.fieldFor(goal)?.dist[node] ?? Infinity)) opts.push({ g: goal, s: 0.95 + p.tastes.culture * 0.5 - d / 90 }); }
    // Wandering with intent: head for somewhere pleasant and unfamiliar.
    const ex = this.exploreNode(v, node); if (ex >= 0) opts.push({ g: { kind: 'explore', node: ex, key: `e${ex}` }, s: 0.2 + p.explorer * 0.38 - rain * 0.35 });
    if (!anyBusiness) { v.happy -= 0.07; this.think(v, 'nothing'); }
    if (!opts.length) return leave;
    const top = Math.max(...opts.map((o) => o.s)); if (top < 0.12) return leave;
    let sum = 0; const wts = opts.map((o) => { const w = Math.exp((o.s - top) / 0.19); sum += w; return w; });
    let r = this.rng.next() * sum; const pick = opts[wts.findIndex((w) => (r -= w) <= 0)] ?? opts[0]!;
    this.announce(v, pick.g); return pick.g;
  }

  private announce(v: Visitor, g: Goal): void {
    if (g.kind === 'explore') this.think(v, 'explore', undefined, 0.6);
    else if (g.kind === 'business') { const n = this.goalName(g); if (v.person.favorites.includes(g.id)) this.think(v, 'favorite', n); else if (v.tips.has(g.id)) this.think(v, 'tip', n, 1, this.rng.chance(0.5) ? 'origin' : 'neo'); else this.think(v, 'heading', n, 0.7); }
  }

  private exploreNode(v: Visitor, from: number): number {
    let best = -1, bs = -Infinity; const ex = this.exitField(this.gates.find((g) => g.id === v.gate) ?? this.gates[0]!); if (!ex) return -1;
    for (let k = 0; k < 14; k++) {
      const x = Math.floor(clamp(v.x / CELL + this.rng.range(-20, 20), 0, GRID_W - 1)), z = Math.floor(clamp(v.z / CELL + this.rng.range(-20, 20), 0, 47)), up = this.nav.deckNodes.length > 0 && this.rng.chance(0.25), n = up ? this.rng.pick(this.nav.deckNodes) : cellIndex(x, z);
      if (!this.nav.walkable(n) || n === from || !Number.isFinite(ex.dist[n]!)) continue;
      const s = this.beauty[n % CELLS]! * 0.2 + Math.min(1, this.traffic[n]! * 0.3) * (v.person.social - 0.3) + (up ? 0.5 : 0) + this.rng.next() * 0.8 - Math.hypot(this.nav.nodeX(n) - v.x, this.nav.nodeZ(n) - v.z) * 0.006;
      if (s > bs) { bs = s; best = n; }
    }
    return best;
  }

  stageLive(id: number): boolean { return this.weather.rain < 0.6 && (this.clock.hour > 17 || this.clock.hour < 2.5) && this.world.entities.has(id); }

  // ---- spots ------------------------------------------------------------------------------------------------------
  private entitySpots(e: Entity): Spot[] { return getModel(e.def, e.level).spots; }
  private spotsUsed(e: Entity): number { let n = 0; for (const k of this.taken.keys()) if (k.startsWith(`${e.id}:`)) n++; return n; }
  private claimSpot(v: Visitor, e: Entity, near = false): boolean {
    const spots = this.entitySpots(e), def = getDef(e.def), c = entityCenter(def, e.x, e.z, e.rot); let pick = -1, bd = Infinity; const start = this.rng.int(0, Math.max(0, spots.length - 1));
    for (let i = 0; i < spots.length; i++) { const k = (start + i) % spots.length; if (this.taken.has(`${e.id}:${k}`)) continue; if (!near) { pick = k; break; } const p = rotateLocal(spots[k]!.x, spots[k]!.z, e.rot), d = Math.hypot(c.x + p.x - v.x, c.z + p.z - v.z); if (d < bd) { bd = d; pick = k; } }
    if (pick < 0) return false;
    const s = spots[pick]!, p = rotateLocal(s.x, s.z, e.rot); this.setSpot(v, `${e.id}:${pick}`, { x: c.x + p.x, y: s.y, z: c.z + p.z, ry: s.ry + (e.rot * Math.PI) / 2, pose: s.pose }); return true;
  }
  /** Ring of standing places around a performance. */
  private claimRing(v: Visitor, key: string, cx: number, cz: number, face: number | null): boolean {
    for (let i = 0; i < 18; i++) {
      const k = `${key}:r${i}`; if (this.taken.has(k)) continue; const row = Math.floor(i / 6), a = (face ?? 0) + (face === null ? (i / 6) * Math.PI * 2 + row * 0.4 : ((i % 6) / 5 - 0.5) * 2.3), r = 2.9 + row * 1.15 + (v.id % 5) * 0.1, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
      if (!this.nav.walkable(this.nav.nodeAt(x, z, false))) continue;
      this.setSpot(v, k, { x, y: 0, z, ry: Math.atan2(cx - x, cz - z), pose: this.rng.chance(0.25) ? Pose.Dance : Pose.Stand }); return true;
    }
    return false;
  }
  private setSpot(v: Visitor, key: string, s: Spot): void { this.freeSpot(v); this.taken.set(key, v.id); v.spotKey = key; v.spot = s; }
  private freeSpot(v: Visitor): void { if (v.spotKey) this.taken.delete(v.spotKey); v.spotKey = ''; v.spot = null; }

  // ---- business visits --------------------------------------------------------------------------------------------
  private doorOf(e: Entity, v: Visitor): { ix: number; iz: number; ox: number; oz: number; yaw: number } {
    const def = getDef(e.def), cells = doorCells(def, e.x, e.z, e.rot); let b = cells[0]!, bd = Infinity; for (const c of cells) { const d = Math.hypot((c.x + 0.5) * CELL - v.x, (c.z + 0.5) * CELL - v.z); if (d < bd) { bd = d; b = c; } }
    const f = rotateLocal(0, 1, e.rot), ox = (b.x + 0.5) * CELL, oz = (b.z + 0.5) * CELL; return { ox, oz, ix: ox - f.x * CELL * 0.95, iz: oz - f.z * CELL * 0.95, yaw: (e.rot * Math.PI) / 2 };
  }
  private goInside(v: Visitor, b: Business, e: Entity): void {
    v.act = Act.Inside; b.inside++; v.timer = this.rng.range(...b.stats.stay) * (0.8 + v.person.patience * 0.4); v.pose = Pose.Stand;
    if (this.rng.chance(0.85) && this.claimSpot(v, e)) { const s = v.spot!; v.x = v.px = s.x; v.y = v.py = s.y; v.z = v.pz = s.z; v.heading = v.pHeading = s.ry; v.pose = s.pose; v.hidden = false; } else v.hidden = true;
  }
  private finishVisit(v: Visitor, b: Business, e: Entity): void {
    b.inside = Math.max(0, b.inside - 1); this.freeSpot(v); v.hidden = false; v.pose = Pose.Stand;
    const d = this.doorOf(e, v); v.x = v.px = d.ix; v.z = v.pz = d.iz; v.y = v.py = 0; v.heading = v.pHeading = d.yaw; v.upper = false; v.act = Act.Leaving; v.wx = d.ox + this.rng.range(-1.2, 1.2); v.wz = d.oz + this.rng.range(-1, 1);
    const amount = Math.min(v.money, Math.round(this.eco.ticket(b) * this.rng.range(0.75, 1.3))); v.money -= amount; v.spent += amount; this.eco.sell(b, amount); this.onSale(v, b, amount);
    let match = 0, w = 0; for (const k in b.stats.tags) { const t = b.stats.tags[k as Tag]!; match += t * v.person.tastes[k as Tag]; w += t; }
    const q = this.eco.quality(b), crowd = b.inside / this.eco.capacity(b), score = clamp(q * 0.62 + (match / w) * 0.34 - (b.price - 1) * 0.55 - Math.max(0, crowd - 0.92) * 0.6 - v.wait * 0.004 + this.rng.range(-0.1, 0.14), 0, 1);
    this.eco.rate(b, 1 + score * 4.6, v.person.home); v.happy = clamp(v.happy + (score - 0.42) * 0.38, 0, 1);
    if (b.stats.tags.food) v.hunger = Math.max(0, v.hunger - 0.75 * b.stats.tags.food); if (b.stats.tags.rest) v.energy = Math.min(1, v.energy + 0.6 * b.stats.tags.rest); if (b.def === 'hotel') v.limit += 160;
    const name = getDef(b.def).name; v.visited.set(b.id, this.now); v.wait = 0; this.note(v, `${name}, ${amount} cr`);
    if (score > 0.72) { this.think(v, 'loved', name); if (!v.person.favorites.includes(b.id)) { v.person.favorites.push(b.id); if (v.person.favorites.length > 3) v.person.favorites.shift(); } } else this.think(v, score > 0.42 ? 'fine' : 'poor', name, 0.7);
  }

  private arriveAt(v: Visitor): void {
    const g = v.goal!;
    if (g.kind === 'explore') { v.act = Act.Watching; v.timer = this.rng.range(2, 7); this.think(v, v.upper ? 'bridge' : 'gaze', undefined, 0.35); v.happy = Math.min(1, v.happy + 0.015); return; }
    if (g.kind === 'exit') { v.act = Act.Departing; return; }
    if (g.kind === 'popup') { const p = this.popups.find((q) => q.id === g.id); if (p && this.claimRing(v, `p${p.id}`, p.x, p.z, null)) { v.act = Act.Watching; v.timer = this.rng.range(14, 34); v.visited.set(-p.id, this.now); this.think(v, 'music'); } else v.act = Act.Deciding; return; }
    const e = this.world.entities.get(g.id); if (!e) { v.act = Act.Deciding; return; }
    if (g.kind === 'decor') {
      v.visited.set(e.id, this.now); const def = getDef(e.def), c = entityCenter(def, e.x, e.z, e.rot);
      const ok = def.id === 'stage' ? this.claimRing(v, `${e.id}`, c.x, c.z, (e.rot * Math.PI) / 2) : this.claimSpot(v, e, true);
      if (!ok) { v.act = Act.Watching; v.timer = this.rng.range(3, 7); return; }
      const sit = v.spot!.pose === Pose.Sit; v.act = sit ? Act.Seated : Act.Watching; v.timer = sit ? this.rng.range(14, 38) : this.rng.range(8, 22); this.think(v, sit ? 'sit' : def.id === 'stage' ? 'music' : 'gaze', undefined, 0.6);
      if (def.id === 'kiosk') { for (const b of this.eco.businesses.values()) if (!v.visited.has(b.id)) v.tips.set(b.id, Math.max(0.35, v.tips.get(b.id) ?? 0)); } this.note(v, sit ? 'Took a seat' : `Stopped at the ${def.name.toLowerCase()}`); return;
    }
    const b = this.eco.businesses.get(g.id); if (!b) { v.act = Act.Deciding; return; }
    if (!isOpen(b.stats.hours, this.clock.hour)) { this.think(v, 'closed', this.goalName(g)); v.happy -= 0.02; v.act = Act.Deciding; v.timer = 1; return; }
    if (b.queue.length === 0 && b.inside < this.eco.capacity(b)) { v.act = Act.Entering; b.demand++; return; }
    if (b.queue.length < 5 + v.person.patience * 9) { b.queue.push(v.id); b.demand++; v.act = Act.Queueing; v.wait = 0; this.think(v, 'queue', undefined, 0.6); }
    else { b.turnedAway++; b.demand++; v.happy -= 0.05; v.visited.set(b.id, this.now); this.think(v, 'crowded', this.goalName(g)); v.act = Act.Deciding; v.timer = 1; }
  }

  // ---- movement ---------------------------------------------------------------------------------------------------
  private face(v: Visitor, yaw: number, dt: number, rate = 7): void { let d = yaw - v.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); v.heading += d * (1 - Math.exp(-rate * dt)); }

  /** Steers toward a point with local avoidance. Returns the remaining distance. */
  private steer(v: Visitor, tx: number, tz: number, dt: number, free = false, scale = 1): number {
    const dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz); if (d < 0.05) { v.moving = damp(v.moving, 0, 8, dt); return d; }
    let sp = v.speed * scale * (this.weather.rain > 0.5 && !v.umbrella ? 1.28 : 1) * (0.82 + v.energy * 0.22), vx = dx / d, vz = dz / d;
    if (!free) {
      let sx = 0, sz = 0, ahead = 0; const hx = Math.floor(v.x / 2), hz = Math.floor(v.z / 2);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cell = this.hash.get((hz + j) * 4096 + hx + i + (v.upper ? 1 << 24 : 0)); if (!cell) continue;
        for (const o of cell) { if (o === v) continue; const ox = v.x - o.x, oz = v.z - o.z, od = Math.hypot(ox, oz); if (od > 1.25 || od < 0.001) continue; const w = (1.25 - od) / 1.25; sx += (ox / od) * w; sz += (oz / od) * w; const f = -(ox * vx + oz * vz) / od; if (f > 0.4) { ahead += w * f; sx += -vz * w * 0.7; sz += vx * w * 0.7; } } }
      vx += sx * 0.85; vz += sz * 0.85; sp *= 1 - Math.min(0.55, ahead * 0.35); const l = Math.hypot(vx, vz) || 1; vx /= l; vz /= l;
    }
    const step = Math.min(sp * dt, d + 0.2), nx = v.x + vx * step, nz = v.z + vz * step;
    if (free || this.nav.walkable(this.nav.nodeAt(nx, nz, v.upper))) { v.x = nx; v.z = nz; }
    else if (this.nav.walkable(this.nav.nodeAt(nx, v.z, v.upper))) v.x = nx; else if (this.nav.walkable(this.nav.nodeAt(v.x, nz, v.upper))) v.z = nz;
    v.moving = damp(v.moving, sp, 8, dt); this.face(v, Math.atan2(vx, vz), dt); return d;
  }

  private walk(v: Visitor, dt: number): void {
    if (v.link) {
      const l = v.link, ax = this.nav.nodeX(l.a), az = this.nav.nodeZ(l.a), bx = this.nav.nodeX(l.b), bz = this.nav.nodeZ(l.b), len = Math.hypot(bx - ax, bz - az), up = l.b >= CELLS;
      l.t += (v.speed * 0.72 * dt) / len; const ux = (bx - ax) / len, uz = (bz - az) / len, lane = clamp(v.lane, -1.1, 1.1) * (up ? 1 : -1) * 0.5 + (up ? 0.55 : -0.55) * 0.9, s = clamp(l.t, 0, 1), h = clamp((s * len - 2) / (len - 4), 0, 1);
      const ease = Math.min(1, l.t * 6, (1 - l.t) * 6 + 0.001); v.x = damp(v.x, ax + (bx - ax) * s - uz * lane * ease, 9, dt); v.z = damp(v.z, az + (bz - az) * s + ux * lane * ease, 9, dt); v.y = (up ? h : 1 - h) * DECK_Y; v.moving = v.speed * 0.8; this.face(v, Math.atan2(ux, uz), dt);
      if (l.t >= 1) { v.upper = up; v.y = up ? DECK_Y : 0; v.link = null; v.wAge = 99; } return;
    }
    const f = v.goal && this.fieldFor(v.goal); let n = this.nav.nodeAt(v.x, v.z, v.upper);
    if (!f) { v.act = Act.Deciding; v.goal = null; return; }
    if (!this.nav.walkable(n) || !Number.isFinite(f.dist[n]!)) { // Construction displaced this visitor.
      if (!this.nav.walkable(n)) { const m = this.nav.nearest(v.x, v.z); if (m >= 0) { v.x = this.nav.nodeX(m); v.z = this.nav.nodeZ(m); v.upper = false; v.y = 0; n = m; } }
      v.act = Act.Deciding; v.goal = null; v.timer = 0.5; v.happy -= 0.02; if (++v.stuck > 6) this.remove(v); return;
    }
    if (f.dist[n] === 0) { this.arriveAt(v); return; }
    v.wAge += dt;
    if (n !== v.wNode || v.wAge > 1.2) {
      v.wNode = n; v.wAge = 0; let cur = n, best = f.next[n]!;
      if (this.nav.isLink(n, best)) { const d = Math.hypot(this.nav.nodeX(n) - v.x, this.nav.nodeZ(n) - v.z); if (d < 1.3) { v.link = { a: n, b: best, t: Math.max(0, 0) }; return; } v.wx = this.nav.nodeX(n); v.wz = this.nav.nodeZ(n); v.wAge = 0.9; }
      else {
        cur = best; for (let k = 0; k < 6; k++) { const m = f.next[cur]!; if (m === cur || this.nav.isLink(cur, m)) break; if (!this.nav.clear(v.x, v.z, this.nav.nodeX(m), this.nav.nodeZ(m), v.upper)) break; cur = m; }
        best = cur; const nx = this.nav.nodeX(best), nz = this.nav.nodeZ(best), dx = nx - v.x, dz = nz - v.z, l = Math.hypot(dx, dz) || 1, atLink = this.nav.isLink(best, f.next[best]!) , ln = atLink ? 0 : v.lane; v.wx = nx - (dz / l) * ln; v.wz = nz + (dx / l) * ln;
        if (!this.nav.walkable(this.nav.nodeAt(v.wx, v.wz, v.upper))) { v.wx = nx; v.wz = nz; }
      }
    }
    if (this.steer(v, v.wx, v.wz, dt) < 0.5) v.wAge = 99;
    // Chance encounters.
    if (!v.group && v.person.social > 0.55 && this.weather.rain < 0.3 && this.rng.chance(dt * 0.02)) this.tryChat(v);
  }

  private tryChat(v: Visitor): void {
    for (const o of this.near(v.x, v.z, v.upper)) if (o !== v && o.act === Act.Walking && !o.link && !o.group && o.person.social > 0.3 && Math.hypot(o.x - v.x, o.z - v.z) < 2.2) {
      const t = this.rng.range(5, 11); for (const [a, b] of [[v, o], [o, v]] as const) { a.act = Act.Chatting; a.timer = t; a.sx = b.x; a.sz = b.z; this.meet(a, b); } return;
    }
  }
  /** Conversation spreads recommendations between dimensions. */
  private meet(a: Visitor, b: Visitor): void {
    a.happy = Math.min(1, a.happy + 0.035); const cross = a.person.home !== b.person.home; this.think(a, cross ? 'chat' : 'chatSame', undefined, 1, b.person.home); if (cross) this.note(a, `Met ${b.person.name}`);
    for (const f of b.person.favorites) { a.tips.set(f, Math.max(a.tips.get(f) ?? 0, 0.7)); const biz = this.eco.businesses.get(f); if (biz) biz.fame[a.person.home] = Math.min(1, (biz.fame[a.person.home] ?? 0.2) + 0.012); }
  }
  private near(x: number, z: number, upper: boolean): Visitor[] { return this.hash.get(Math.floor(z / 2) * 4096 + Math.floor(x / 2) + (upper ? 1 << 24 : 0)) ?? []; }

  // ---- main step --------------------------------------------------------------------------------------------------
  step(dt: number, now: number): void {
    this.now = now; this.tick++; this.nav.sync(); if (this.beautyVersion !== this.world.version) { this.computeBeauty(); this.syncGates(); }
    this.hash.clear(); this.counts.fill(0);
    for (const v of this.list) { if (v.hidden || v.act === Act.Inside) continue; const k = Math.floor(v.z / 2) * 4096 + Math.floor(v.x / 2) + (v.upper ? 1 << 24 : 0), l = this.hash.get(k); if (l) l.push(v); else this.hash.set(k, [v]); const n = this.nav.nodeAt(v.x, v.z, v.upper); if (n >= 0) this.counts[n]!++; }
    if (this.tick % 5 === 0) { const c = this.nav.congestion, t = this.traffic; for (let i = 0; i < NODES; i++) { const q = this.counts[i]!; if (q || c[i]! > 0.001) c[i]! += (q - c[i]!) * 0.05; if (q || t[i]! > 0.001) t[i]! += (q - t[i]!) * 0.006; } }
    this.nav.refresh(now); this.arrive(dt);
    for (let i = this.popups.length - 1; i >= 0; i--) if (now > this.popups[i]!.until) this.popups.splice(i, 1);
    for (let i = this.list.length - 1; i >= 0; i--) { const v = this.list[i]!; v.px = v.x; v.py = v.y; v.pz = v.z; v.pHeading = v.heading; this.update(v, dt, i); }
  }

  private arrive(dt: number): void {
    let cap = 0; for (const b of this.eco.businesses.values()) if (isOpen(b.stats.hours, this.clock.hour)) cap += this.eco.capacity(b) * (this.world.isConnected(this.world.entities.get(b.id)!) ? 1 : 0);
    const h = this.clock.hour, curve = h < 4 ? 0.85 : h < 7 ? 0.5 : h < 11 ? 0.65 : h < 17 ? 0.78 : h < 19 ? 0.92 : 1.08;
    this.target = Math.min(this.maxPopulation, (12 + cap * 1.15 + this.beautyTotal * 0.25) * curve * (0.55 + this.farewell * 0.75) * (1 - this.weather.rain * 0.18) * this.surge * (1 + 0.25 * (this.gates.length - 1)));
    const gap = this.target - this.list.length; this.spawnAcc += dt * clamp(gap / 45, 0.02, 1.6 * this.surge) * (gap > 0 ? 1 : 0);
    while (this.spawnAcc > 1) { this.spawnAcc -= 1; this.spawnGroup(); }
  }

  private update(v: Visitor, dt: number, index: number): void {
    v.age += dt; v.thoughtAge += dt; v.energy = Math.max(0, v.energy - dt * (v.act === Act.Walking ? 0.0021 : 0.0011)); v.hunger = Math.min(1, v.hunger + dt * 0.0024); const rain = this.weather.rain;
    if (OUT(v.act) || v.spot) v.umbrella = v.hasUmbrella && rain > 0.16 && v.act !== Act.Inside && v.act !== Act.Performing;
    if ((this.tick + index) % 20 === 0 && !v.hidden) {
      const n = this.nav.nodeAt(v.x, v.z, v.upper);
      if (n >= 0 && v.act !== Act.Inside) { const c = this.nav.congestion[n]!; v.happy = clamp(v.happy + (Math.min(4, this.beauty[n % CELLS]!) * 0.0016 - (c > 5 ? (c - 5) * 0.004 : 0) - (rain > 0.3 && !v.umbrella ? 0.006 : 0) - (v.hunger > 0.85 ? 0.004 : 0)) , 0, 1); this.mood[n % CELLS]! += (v.happy - this.mood[n % CELLS]!) * 0.15; if (c > 7) this.think(v, 'crowded', this.goalName(v.goal), 0.1); }
      if (v.thoughtAge > 16) { if (rain > 0.3 && !v.umbrella && v.act !== Act.Inside) this.think(v, 'rain', undefined, 0.2); else if (v.hunger > 0.8) this.think(v, 'hungry', undefined, 0.15); else if (this.clock.night > 0.8) this.think(v, 'night', undefined, 0.05); }
    }
    switch (v.act) {
      case Act.Arriving: { const g = this.gates.find((q) => q.id === v.gate) ?? this.gates[0]!; const tx = g.steps.x + v.sx * 1.5, tz = g.steps.z + v.sz * 1.5; const d = this.steer(v, tx, tz, dt, true, 0.95); const total = Math.hypot(g.portal.x - g.steps.x, g.portal.z - g.steps.z) || 1; v.y = this.gateHeight(g, d / total); if (d < 0.6) { v.y = 0; v.act = Act.Deciding; v.timer = this.rng.range(0, 2.5); } break; }
      case Act.Deciding: {
        v.moving = damp(v.moving, 0, 8, dt); v.y = v.upper ? DECK_Y : 0; if ((v.timer -= dt) > 0) break;
        const G = v.group;
        if (G && G.members.length > 1) {
          if (G.goal && G.seq > v.goalSeq) { v.goalSeq = G.seq; v.goal = G.goal; }
          else { const ready = G.members.every((m) => m.act === Act.Deciding || m.act === Act.Arriving); v.wait += dt; if (!ready && v.wait < 16) { const lead = G.members[0]!; if (lead !== v) this.face(v, Math.atan2(lead.x - v.x, lead.z - v.z), dt, 3); break; } v.wait = 0; G.goal = this.choose(v); G.seq++; v.goalSeq = G.seq; v.goal = G.goal; if (G.goal.kind === 'exit') for (const m of G.members) m.limit = 0; }
        } else v.goal = this.choose(v);
        v.act = Act.Walking; v.wAge = 99; v.wNode = -1; break;
      }
      case Act.Walking: this.walk(v, dt); break;
      case Act.Entering: { const e = v.goal?.kind === 'business' ? this.world.entities.get(v.goal.id) : undefined, b = e && this.eco.businesses.get(e.id); if (!e || !b) { v.act = Act.Deciding; break; } const d = this.doorOf(e, v); if (this.steer(v, d.ix, d.iz, dt, true) < 0.6) { if (b.inside < this.eco.capacity(b)) this.goInside(v, b, e); else { b.queue.unshift(v.id); v.act = Act.Queueing; } } break; }
      case Act.Queueing: {
        const e = v.goal?.kind === 'business' ? this.world.entities.get(v.goal.id) : undefined, b = e && this.eco.businesses.get(e.id); if (!e || !b) { v.act = Act.Deciding; break; } const k = b.queue.indexOf(v.id); if (k < 0) { v.act = Act.Deciding; break; }
        if (k === 0 && b.inside < this.eco.capacity(b)) { b.queue.shift(); v.act = Act.Entering; break; }
        const cells = doorCells(getDef(e.def), e.x, e.z, e.rot).filter((c) => this.world.walkableGround(c.x, c.z)), c = cells[0]; if (!c) { this.leaveQueue(v); v.act = Act.Deciding; break; } const side = rotateLocal(1, 0, e.rot), out = rotateLocal(0, 1, e.rot);
        // Line runs along the frontage, folding back every eight people.
        const row = Math.floor(k / 8), col = row % 2 ? 7 - (k % 8) : k % 8; let qx = (c.x + 0.5) * CELL + side.x * col * 0.85 - out.x * (1.1 - row * 0.9), qz = (c.z + 0.5) * CELL + side.z * col * 0.85 - out.z * (1.1 - row * 0.9); if (!this.nav.walkable(this.nav.nodeAt(qx, qz, false))) { qx = (c.x + 0.5) * CELL + ((k * 0.7) % 3) - 1.5; qz = (c.z + 0.5) * CELL + ((k * 1.1) % 3) - 1.5; }
        const d = Math.hypot(qx - v.x, qz - v.z); if (d > 0.25) this.steer(v, qx, qz, dt, true, Math.min(1, d + 0.3)); else { v.moving = damp(v.moving, 0, 8, dt); this.face(v, Math.atan2(-side.x, -side.z), dt, 3); }
        v.wait += dt; v.happy -= dt * 0.0016 * (1.4 - v.person.patience); if (v.wait > 18 + v.person.patience * 55 || !isOpen(b.stats.hours, this.clock.hour)) { this.leaveQueue(v); b.turnedAway++; v.visited.set(b.id, this.now); this.think(v, 'crowded', this.goalName(v.goal)); v.happy -= 0.05; v.act = Act.Deciding; v.wait = 0; } break;
      }
      case Act.Inside: { v.moving = 0; if ((v.timer -= dt) > 0) break; const id = v.goal?.kind === 'business' ? v.goal.id : -1, b = this.eco.businesses.get(id), e = this.world.entities.get(id); if (b && e) this.finishVisit(v, b, e); else this.eject(v); break; }
      case Act.Leaving: if (this.steer(v, v.wx, v.wz, dt, true) < 0.4) { v.act = Act.Deciding; v.timer = this.rng.range(0.4, 3); if (!this.nav.walkable(this.nav.nodeAt(v.x, v.z, false))) { const m = this.nav.nearest(v.x, v.z); if (m >= 0) { v.x = this.nav.nodeX(m); v.z = this.nav.nodeZ(m); } } } break;
      case Act.Seated: case Act.Watching: {
        v.timer -= dt; const s = v.spot;
        if (s) { const d = Math.hypot(s.x - v.x, s.z - v.z); if (d > 0.18 && v.pose !== Pose.Sit) this.steer(v, s.x, s.z, dt, true, Math.min(1, d + 0.3)); else { v.moving = damp(v.moving, 0, 9, dt); v.x = damp(v.x, s.x, 10, dt); v.z = damp(v.z, s.z, 10, dt); v.y = s.y; v.pose = s.pose; this.face(v, s.ry, dt, 6); } } else { v.moving = damp(v.moving, 0, 8, dt); if (this.rng.chance(dt * 0.25)) v.sx = this.rng.range(-2, 2); this.face(v, v.pHeading + v.sx * dt, dt, 4); }
        if (v.act === Act.Seated) v.energy = Math.min(1, v.energy + dt * 0.011); if (this.rng.chance(dt * 0.05)) { const o = this.near(v.x, v.z, v.upper).find((q) => q !== v && (q.act === Act.Seated || q.act === Act.Watching)); if (o) this.meet(v, o); } v.happy = Math.min(1, v.happy + dt * 0.0014);
        if (v.timer <= 0 || (v.act === Act.Seated && rain > 0.45)) { this.freeSpot(v); v.pose = Pose.Stand; v.y = v.upper ? DECK_Y : 0; const n = this.nav.nodeAt(v.x, v.z, v.upper); if (!this.nav.walkable(n)) { const m = this.nav.nearest(v.x, v.z); if (m >= 0) { v.x = this.nav.nodeX(m); v.z = this.nav.nodeZ(m); } } v.act = Act.Deciding; v.timer = this.rng.range(0, 1.5); } break;
      }
      case Act.Chatting: v.moving = damp(v.moving, 0, 9, dt); this.face(v, Math.atan2(v.sx - v.x, v.sz - v.z), dt, 5); if ((v.timer -= dt) <= 0) { v.act = v.goal ? Act.Walking : Act.Deciding; v.wAge = 99; } break;
      case Act.Performing: v.moving = 0; v.pose = Pose.Dance; if ((v.timer -= dt) <= 0) { v.pose = Pose.Stand; v.act = Act.Deciding; v.happy = 1; } break;
      case Act.Departing: { const g = this.gates.find((q) => q.id === v.gate) ?? this.gates[0]!; const total = Math.hypot(g.portal.x - g.steps.x, g.portal.z - g.steps.z) || 1, d = this.steer(v, g.portal.x + v.sx * 0.6, g.portal.z + v.sz * 0.6, dt, true); v.y = this.gateHeight(g, 1 - d / total); if (d < 0.7) this.depart(v); break; }
    }
  }

  /** Height along the approach. 0 = foot of the steps, 1 = portal threshold. */
  private gateHeight(g: GateInfo, t: number): number { return g.portal.y * clamp(t / 0.3, 0, 1); }

  private leaveQueue(v: Visitor): void { for (const b of this.eco.businesses.values()) { const k = b.queue.indexOf(v.id); if (k >= 0) b.queue.splice(k, 1); } }
  private eject(v: Visitor): void { this.freeSpot(v); v.hidden = false; v.pose = Pose.Stand; const m = this.nav.nearest(v.x, v.z, 14); if (m < 0) { this.remove(v); return; } v.x = v.px = this.nav.nodeX(m); v.z = v.pz = this.nav.nodeZ(m); v.y = v.py = 0; v.upper = false; v.act = Act.Deciding; v.timer = 0.5; v.goal = null; }

  private depart(v: Visitor): void {
    this.departures++; this.farewell += (v.happy - this.farewell) * 0.02; if (v.happy > 0.6) { this.satisfied++; if (this.rng.chance(0.4)) { this.regulars.push(v.person); if (this.regulars.length > 140) this.regulars.shift(); } } this.onDepart(v); this.remove(v);
  }
  remove(v: Visitor): void {
    this.freeSpot(v); this.leaveQueue(v); if (v.act === Act.Inside && v.goal?.kind === 'business') { const b = this.eco.businesses.get(v.goal.id); if (b) b.inside = Math.max(0, b.inside - 1); }
    if (v.group) { const i = v.group.members.indexOf(v); if (i >= 0) v.group.members.splice(i, 1); } const i = this.list.indexOf(v); if (i >= 0) this.list.splice(i, 1); this.byId.delete(v.id);
  }
  /** A structure is going away: release everyone attached to it. */
  evacuate(id: number): void { for (const v of [...this.list]) { if (v.goal && 'id' in v.goal && v.goal.kind !== 'popup' && v.goal.id === id) { if (v.act === Act.Inside || v.act === Act.Entering || v.act === Act.Seated || v.act === Act.Watching || v.act === Act.Queueing) { if (v.act === Act.Inside) { const b = this.eco.businesses.get(id); if (b) b.inside = Math.max(0, b.inside - 1); } this.eject(v); } v.goal = null; if (v.act === Act.Walking) v.act = Act.Deciding; if (v.group?.goal && 'id' in v.group.goal && v.group.goal.id === id) v.group.goal = null; } } }

  /** Someone starts playing where people already gather. */
  startBusker(): Popup | null {
    let best = -1, bs = 0; for (let i = 0; i < CELLS; i++) { if (!this.nav.walkable(i)) continue; const x = i % GRID_W, z = Math.floor(i / GRID_W); if (z < 3) continue; let open = 0; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (this.nav.walkable(cellIndex(x + k, z + j))) open++; if (open < 8 || this.world.occupied[i]) continue; const s = (this.traffic[i]! + 0.05) * (0.5 + this.rng.next()); if (s > bs) { bs = s; best = i; } }
    if (best < 0) return null; const performer = this.list.filter((v) => v.act === Act.Walking && !v.group && !v.upper && !v.link).sort((a, b) => Math.hypot(this.nav.nodeX(best) - a.x, this.nav.nodeZ(best) - a.z) - Math.hypot(this.nav.nodeX(best) - b.x, this.nav.nodeZ(best) - b.z))[0]; if (!performer) return null;
    const p: Popup = { id: this.popupId++, kind: 'busker', x: performer.x, z: performer.z, node: this.nav.nodeAt(performer.x, performer.z, false), until: this.now + this.rng.range(80, 140), label: `${performer.person.name}'s performance` }; performer.act = Act.Performing; performer.timer = p.until - this.now; performer.thought = 'If I play, will they stop?'; performer.thoughtAge = 0; this.popups.push(p); return p;
  }

  beautyTotal = 0;
  beautyAt(x: number, z: number): number { return this.beauty[cellIndex(x, z)]!; }
  private computeBeauty(): void {
    this.beautyVersion = this.world.version; this.beauty.fill(0); this.beautyTotal = 0;
    for (const e of this.world.entities.values()) { const def = getDef(e.def); const b = isBuilding(def) ? 0.6 : def.beauty; if (!b) continue; this.beautyTotal += isBuilding(def) ? 0 : Math.sqrt(b); const c = entityCenter(def, e.x, e.z, e.rot), cx = Math.floor(c.x / CELL), cz = Math.floor(c.z / CELL); for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const x = cx + i, z = cz + j; if (x < 0 || z < 0 || x >= GRID_W || z >= 48) continue; this.beauty[cellIndex(x, z)]! += b * Math.max(0, 1 - Math.hypot(i, j) / 5); } }
    this.beautyTotal = Math.min(120, this.beautyTotal);
  }
}
