import { CELL, GRID_W, PARCEL, PARCELS_X, PARCELS_Z, cellIndex, inGrid } from '../core/constants';
import { DECK_PRICE, LAWN_PRICE, PATHS, getDef, isBuilding } from '../data/catalog';
import type { Engine } from '../render/engine';
import { Mark } from '../render/ground';
import type { Game } from '../sim/game';
import { Path, type Verdict, doorCells, footprint } from '../world/world';

export type Tool =
  | { kind: 'none' }
  | { kind: 'place'; def: string; storage: number }
  | { kind: 'move'; id: number }
  | { kind: 'pave'; path: Path }
  | { kind: 'deck'; on: boolean }
  | { kind: 'demolish' }
  | { kind: 'land' };
export interface ToolStatus { title: string; detail: string; tone: 'ok' | 'warn' | 'bad' | 'idle'; canConfirm: boolean; rotates: boolean; brush: boolean }
type Cell = { x: number; z: number };

/** Turns pointer positions into construction. Knows nothing about DOM events or panels. */
export class Tools {
  tool: Tool = { kind: 'none' }; rot = 0; brush: 1 | 2 | 3 | 'area' = 2; status: ToolStatus = this.idle(); selected = 0;
  onChange: () => void = () => {}; onResult: (what: 'place' | 'build' | 'pave' | 'demolish' | 'deny' | 'store', reason?: string) => void = () => {};
  private at: { x: number; z: number } | null = null; private start: Cell | null = null; private stroke: Cell[] = [];

  constructor(private g: Game, private e: Engine) {}
  private idle(): ToolStatus { return { title: '', detail: '', tone: 'idle', canConfirm: false, rotates: false, brush: false }; }
  get active(): boolean { return this.tool.kind !== 'none'; }
  /** Drawing tools take over the drag gesture; the rest leave it to the camera. */
  get draws(): boolean { return this.tool.kind === 'pave' || this.tool.kind === 'deck'; }
  get drawing(): boolean { return this.start !== null; }

  use(t: Tool): void {
    this.tool = t; this.start = null; this.stroke = []; this.selected = 0; if (t.kind === 'move') this.rot = this.g.world.entities.get(t.id)?.rot ?? 0; if (t.kind === 'none') { this.at = null; this.e.setGhost(null); this.e.ground.mark([]); }
    this.refresh(); this.onChange();
  }
  cancel(): void { if (this.start) { this.start = null; this.stroke = []; this.refresh(); this.onChange(); } else this.use({ kind: 'none' }); }
  rotate(d = 1): void { if (this.tool.kind === 'place' || this.tool.kind === 'move') { this.rot = (this.rot + d + 4) & 3; this.refresh(); this.onChange(); } }
  select(id: number): void { this.selected = id; this.refresh(); }

  /** Pointer moved to a ground position in metres. */
  hover(p: { x: number; z: number } | null): void { if (!p || (!this.active)) return; this.at = p; if (this.start) this.extend(); this.refresh(); this.onChange(); }
  private cell(p: { x: number; z: number }): Cell { return { x: Math.floor(p.x / CELL), z: Math.floor(p.z / CELL) }; }
  /** Footprint origin so the item is centred under the pointer. */
  private origin(def: string): Cell { const f = footprint(getDef(def), this.rot), p = this.at!; return { x: Math.round(p.x / CELL - f.w / 2), z: Math.round(p.z / CELL - f.d / 2) }; }

  // ---- strokes ----------------------------------------------------------------------------------------------------
  begin(p: { x: number; z: number }): void { if (!this.draws) return; this.at = p; this.start = this.cell(p); this.extend(); this.refresh(); this.onChange(); }
  private extend(): void {
    const a = this.start!, b = this.cell(this.at!), out: Cell[] = [], push = (x: number, z: number): void => { if (inGrid(x, z)) out.push({ x, z }); };
    if (this.brush === 'area') { for (let z = Math.min(a.z, b.z); z <= Math.max(a.z, b.z); z++) for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) push(x, z); }
    else { const w = this.brush, wide = Math.abs(b.x - a.x) >= Math.abs(b.z - a.z), o = Math.floor((w - 1) / 2);
      // An L: along the longer axis first, then the remainder.
      const legs: [Cell, Cell][] = wide ? [[a, { x: b.x, z: a.z }], [{ x: b.x, z: a.z }, b]] : [[a, { x: a.x, z: b.z }], [{ x: a.x, z: b.z }, b]];
      for (const [p, q] of legs) { const dx = Math.sign(q.x - p.x), dz = Math.sign(q.z - p.z), n = Math.max(Math.abs(q.x - p.x), Math.abs(q.z - p.z)); for (let i = 0; i <= n; i++) for (let s = 0; s < w; s++) for (let t = 0; t < w; t++) push(p.x + dx * i + s - o, p.z + dz * i + t - o); } }
    const seen = new Set<number>(); this.stroke = out.filter((c) => { const i = cellIndex(c.x, c.z); return !seen.has(i) && (seen.add(i), true); });
  }
  end(): void {
    const t = this.tool; if (!this.start) return; const cells = this.stroke; this.start = null; this.stroke = []; const r = t.kind === 'pave' ? this.g.pave(cells, t.path) : t.kind === 'deck' ? this.g.buildDeck(cells, t.on) : null;
    if (r) this.onResult(r.ok ? 'pave' : 'deny', r.reason); this.refresh(); this.onChange();
  }

  // ---- committing -------------------------------------------------------------------------------------------------
  /** Place, move, demolish or buy at the current position. Returns true when something happened. */
  commit(): boolean {
    const t = this.tool, g = this.g; if (!this.at) return false; const done = (r: Verdict, what: 'place' | 'build' | 'demolish'): boolean => { this.onResult(r.ok ? what : 'deny', r.reason); this.refresh(); this.onChange(); return r.ok; };
    if (t.kind === 'place') { const o = this.origin(t.def), def = getDef(t.def), r = g.place(t.def, o.x, o.z, this.rot, t.storage), ok = done(r, isBuilding(def) ? 'build' : 'place'); if (ok && (t.storage >= 0 || isBuilding(def))) this.use({ kind: 'none' }); return ok; }
    if (t.kind === 'move') { const e = g.world.entities.get(t.id); if (!e) { this.use({ kind: 'none' }); return false; } const o = this.origin(e.def), ok = done(g.move(t.id, o.x, o.z, this.rot), 'build'); if (ok) this.use({ kind: 'none' }); return ok; }
    if (t.kind === 'demolish') { const c = this.cell(this.at), k = inGrid(c.x, c.z) ? cellIndex(c.x, c.z) : -1; if (k < 0) return false; const e = g.world.entityAt(c.x, c.z); if (e) { const back = g.demolish(e.id); return done(back || g.sandbox ? { ok: true } : { ok: false, reason: 'Gateways cannot be demolished' }, 'demolish'); } if (g.world.deck[k]) return done(g.buildDeck([c], false), 'demolish'); return done(g.pave([c], 0), 'demolish'); }
    if (t.kind === 'land') { const p = this.parcel(); return p < 0 ? false : done(g.expand(p), 'build'); }
    return false;
  }
  private parcel(): number { if (!this.at) return -1; const x = Math.floor(this.at.x / (PARCEL * CELL)), z = Math.floor(this.at.z / (PARCEL * CELL)); return x < 0 || z < 0 || x >= PARCELS_X || z >= PARCELS_Z ? -1 : z * PARCELS_X + x; }

  // ---- feedback ---------------------------------------------------------------------------------------------------
  refresh(): void {
    const t = this.tool, g = this.g, G = this.e.ground, U = G.uniforms; U.uGrid.value = this.active ? 1 : 0; U.uParcel.value = -1; const cr = (n: number): string => n.toLocaleString('en-US'); let s = this.idle(); const marks: { i: number; m: Mark }[] = []; const mark = (c: Cell, m: Mark): void => { if (inGrid(c.x, c.z)) marks.push({ i: cellIndex(c.x, c.z), m }); };
    if (t.kind === 'none') { this.e.setGhost(null); const e = g.world.entities.get(this.selected); if (e) { const f = footprint(getDef(e.def), e.rot); for (let z = 0; z < f.d; z++) for (let x = 0; x < f.w; x++) mark({ x: e.x + x, z: e.z + z }, Mark.Select); } }
    else if (t.kind === 'place' || t.kind === 'move') {
      const e = t.kind === 'move' ? g.world.entities.get(t.id) : null, id = t.kind === 'place' ? t.def : (e?.def ?? ''); if (!id) return; const def = getDef(id), level = e?.level ?? (t.kind === 'place' ? (g.storage[t.storage]?.level ?? 1) : 1), cost = t.kind === 'place' && t.storage < 0 ? def.price : 0; s = { title: t.kind === 'move' ? `Move ${def.name}` : def.name, detail: cost ? `${cr(cost)} credits. Choose a spot` : 'Choose a spot', tone: 'idle', canConfirm: false, rotates: true, brush: false };
      if (this.at) {
        const o = this.origin(id), v = g.world.check(def, o.x, o.z, this.rot, e?.id ?? 0), poor = !g.economy.canAfford(cost); const ok = v.ok && !poor; this.e.setGhost(id, level, o.x, o.z, this.rot, ok); const f = footprint(def, this.rot); for (let z = 0; z < f.d; z++) for (let x = 0; x < f.w; x++) mark({ x: o.x + x, z: o.z + z }, ok ? Mark.Ok : Mark.Bad);
        const doors = doorCells(def, o.x, o.z, this.rot), linked = doors.some((d) => g.world.walkableGround(d.x, d.z)); if (v.ok) for (const d of doors) mark(d, g.world.walkableGround(d.x, d.z) ? Mark.Ok : Mark.Warn);
        s.canConfirm = ok; s.tone = !ok ? 'bad' : v.warning ? 'warn' : 'ok'; s.detail = !v.ok ? (v.reason ?? 'Cannot build here') : poor ? `Needs ${cr(Math.ceil(cost - g.economy.credits))} more credits` : `${cost ? `${cr(cost)} credits. ` : ''}${v.warning ?? (doors.length && linked ? 'Entrance meets the path' : 'Clear')}`;
      }
    } else if (t.kind === 'pave' || t.kind === 'deck') {
      const erase = t.kind === 'pave' ? t.path === Path.None : !t.on, unit = t.kind === 'deck' ? DECK_PRICE : t.path === Path.Lawn ? LAWN_PRICE : (PATHS.find((p) => p.id === t.path)?.price ?? 0), name = t.kind === 'deck' ? (t.on ? 'Elevated walkway' : 'Remove walkway') : t.path === Path.Lawn ? 'Lawn' : t.path === Path.None ? 'Remove paving' : PATHS.find((p) => p.id === t.path)!.name;
      const can = (c: Cell): Verdict => (t.kind === 'deck' ? g.world.canDeck(c.x, c.z, t.on) : g.world.canPave(c.x, c.z, t.path)); const cells = this.start ? this.stroke : this.at ? [this.cell(this.at)] : []; let n = 0; for (const c of cells) { const v = can(c); if (v.ok) n++; mark(c, v.ok ? (erase ? Mark.Warn : Mark.Ok) : Mark.Bad); }
      const cost = n * unit, poor = !erase && !g.economy.canAfford(cost); s = { title: name, detail: !this.start ? (erase ? 'Drag across what should go' : `Drag to lay. ${unit} credits a square`) : poor ? `${cr(cost)} credits. Not enough` : n ? (erase ? `${n} squares` : `${n} squares, ${cr(cost)} credits`) : (can(cells[0]!).reason ?? 'Nothing to change here'), tone: !this.start ? 'idle' : poor || !n ? 'bad' : 'ok', canConfirm: false, rotates: false, brush: true };
    } else if (t.kind === 'demolish') {
      s = { title: 'Demolish', detail: 'Pick a structure, walkway or path. 60% of its price returns', tone: 'idle', canConfirm: false, rotates: false, brush: false }; if (this.at) { const c = this.cell(this.at), e = g.world.entityAt(c.x, c.z); if (e) { const d = getDef(e.def), f = footprint(d, e.rot); for (let z = 0; z < f.d; z++) for (let x = 0; x < f.w; x++) mark({ x: e.x + x, z: e.z + z }, Mark.Bad); s.detail = d.category === 'gateway' && !g.sandbox ? 'Gateways cannot be demolished' : `${d.name}. Returns ${cr(Math.round(d.price * 0.6))} credits`; s.tone = 'warn'; s.canConfirm = d.category !== 'gateway' || g.sandbox; } else if (inGrid(c.x, c.z) && (g.world.deck[c.z * GRID_W + c.x] || g.world.canPave(c.x, c.z, Path.None).ok)) { mark(c, Mark.Warn); s.detail = g.world.deck[c.z * GRID_W + c.x] ? 'Walkway section' : 'Paving. No refund'; s.tone = 'warn'; s.canConfirm = true; } }
    } else {
      const p = this.parcel(), price = g.parcelPrice(); U.uParcel.value = p >= 0 && g.world.canExpand(p) ? p : -1; s = { title: 'Buy land', detail: `Pick a parcel beside yours. ${cr(price)} credits`, tone: 'idle', canConfirm: false, rotates: false, brush: false }; if (p >= 0) { if (g.world.owned[p]) s.detail = 'You own this parcel'; else if (!g.world.canExpand(p)) { s.detail = 'Must touch land you own'; s.tone = 'bad'; } else { const rich = g.economy.canAfford(price); s.detail = rich ? `Clears the old blocks here. ${cr(price)} credits` : `Needs ${cr(Math.ceil(price - g.economy.credits))} more credits`; s.tone = rich ? 'ok' : 'bad'; s.canConfirm = rich; } }
    }
    G.mark(marks); this.status = s;
  }
}
