import { CELL, CELLS, FORECOURT, PARCEL, PARCELS_X, PARCELS_Z, RAIL_PILLAR_ROWS, RAIL_X0, RAIL_X1, cellIndex, inGrid } from '../core/constants';
import { Emitter } from '../core/emitter';
import type { PlaceDef } from '../data/types';
import { getDef } from '../data/catalog';

export const enum Path { None = 0, Slab = 1, Asphalt = 2, Plaza = 3, Lawn = 4 }

export interface Entity {
  id: number;
  def: string;
  /** Minimum corner cell of the rotated footprint. */
  x: number;
  z: number;
  rot: number;
  level: number;
}

export interface WorldEvents {
  /** Structures or paths changed; navigation and rendering should refresh. */
  entities: { added?: Entity; removed?: Entity };
  paths: undefined;
  decks: undefined;
  parcels: undefined;
  reset: undefined;
}

export interface Verdict { ok: boolean; reason?: string; warning?: string }

export interface CellPos { x: number; z: number }

/** Footprint size after rotation. */
export const footprint = (def: PlaceDef, rot: number): { w: number; d: number } =>
  rot % 2 ? { w: def.d, d: def.w } : { w: def.w, d: def.d };

/** World-space centre of a placed footprint. */
export const entityCenter = (def: PlaceDef, x: number, z: number, rot: number): { x: number; z: number } => {
  const f = footprint(def, rot);
  return { x: (x + f.w / 2) * CELL, z: (z + f.d / 2) * CELL };
};

/** Rotate a local offset by quarter turns (front +z at 0, +x at 1, -z at 2, -x at 3). */
export const rotateLocal = (lx: number, lz: number, rot: number): { x: number; z: number } => {
  switch (rot & 3) {
    case 1: return { x: lz, z: -lx };
    case 2: return { x: -lx, z: -lz };
    case 3: return { x: -lz, z: lx };
    default: return { x: lx, z: lz };
  }
};

/** Cells immediately outside each door. */
export function doorCells(def: PlaceDef, x: number, z: number, rot: number): CellPos[] {
  if (!('doors' in def)) return [];
  const c = entityCenter(def, x, z, rot);
  return def.doors.map((dx) => {
    const p = rotateLocal((dx + 0.5 - def.w / 2) * CELL, (def.d / 2 + 0.5) * CELL, rot);
    return { x: Math.floor((c.x + p.x) / CELL), z: Math.floor((c.z + p.z) / CELL) };
  });
}

/** The ground cell at the foot and the deck cell at the head of a staircase. */
export function stairEnds(def: PlaceDef, x: number, z: number, rot: number): { foot: CellPos; head: CellPos } {
  const c = entityCenter(def, x, z, rot);
  const off = (def.d / 2 + 0.5) * CELL;
  const f = rotateLocal(0, off, rot);
  const h = rotateLocal(0, -off, rot);
  return {
    foot: { x: Math.floor((c.x + f.x) / CELL), z: Math.floor((c.z + f.z) / CELL) },
    head: { x: Math.floor((c.x + h.x) / CELL), z: Math.floor((c.z + h.z) / CELL) },
  };
}

export const isRailPillar = (x: number, z: number): boolean => x >= RAIL_X0 && x <= RAIL_X1 && RAIL_PILLAR_ROWS.includes(z);
export const isForecourt = (x: number, z: number): boolean => x >= FORECOURT.x0 && x <= FORECOURT.x1 && z >= FORECOURT.z0 && z <= FORECOURT.z1;

/** Authoritative spatial state: terrain layers, ownership and placed entities. */
export class World {
  readonly events = new Emitter<WorldEvents>();
  readonly path = new Uint8Array(CELLS);
  readonly deck = new Uint8Array(CELLS);
  readonly owned = new Uint8Array(PARCELS_X * PARCELS_Z);
  /** Entity id occupying each ground cell, or 0. */
  readonly occupied = new Int32Array(CELLS);
  readonly entities = new Map<number, Entity>();
  /** Bumped on every structural change so caches can detect staleness. */
  version = 0;
  private nextId = 1;

  constructor() { this.clear(); }

  clear(): void {
    this.path.fill(0); this.deck.fill(0); this.owned.fill(0); this.occupied.fill(0);
    this.entities.clear(); this.nextId = 1;
    for (let z = FORECOURT.z0; z <= FORECOURT.z1; z++)
      for (let x = FORECOURT.x0; x <= FORECOURT.x1; x++) this.path[cellIndex(x, z)] = Path.Plaza;
    this.version++;
  }

  parcelOf(x: number, z: number): number { return Math.floor(z / PARCEL) * PARCELS_X + Math.floor(x / PARCEL); }
  ownsCell(x: number, z: number): boolean { return inGrid(x, z) && this.owned[this.parcelOf(x, z)] === 1; }

  setOwned(parcel: number, on: boolean): void { this.owned[parcel] = on ? 1 : 0; this.version++; this.events.emit('parcels', undefined); }

  /** A parcel can be bought when it touches land already owned. */
  canExpand(parcel: number): boolean {
    if (this.owned[parcel]) return false;
    const x = parcel % PARCELS_X, z = Math.floor(parcel / PARCELS_X);
    return ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).some(([dx, dz]) => {
      const nx = x + dx, nz = z + dz;
      return nx >= 0 && nz >= 0 && nx < PARCELS_X && nz < PARCELS_Z && this.owned[nz * PARCELS_X + nx] === 1;
    });
  }

  entityAt(x: number, z: number): Entity | undefined {
    return inGrid(x, z) ? this.entities.get(this.occupied[cellIndex(x, z)]!) : undefined;
  }

  blocksGround(e: Entity): boolean {
    const def = getDef(e.def);
    return def.category === 'building' || def.category === 'gateway' || ('blocks' in def && def.blocks);
  }

  walkableGround(x: number, z: number): boolean {
    if (!inGrid(x, z)) return false;
    const i = cellIndex(x, z);
    const p = this.path[i]!;
    if (p === Path.None || p === Path.Lawn || isRailPillar(x, z)) return false;
    const e = this.occupied[i] ? this.entities.get(this.occupied[i]!) : undefined;
    return !e || !this.blocksGround(e);
  }

  /** Whether a definition can be placed. `ignore` lets a relocation overlap its old footprint. */
  check(def: PlaceDef, x: number, z: number, rot: number, ignore = 0): Verdict {
    const f = footprint(def, rot);
    const solid = 'blocks' in def ? def.blocks : true;
    for (let j = 0; j < f.d; j++) for (let i = 0; i < f.w; i++) {
      const cx = x + i, cz = z + j;
      if (!inGrid(cx, cz)) return { ok: false, reason: 'Outside the survey area' };
      if (!this.ownsCell(cx, cz)) return { ok: false, reason: 'You do not own this land' };
      const k = cellIndex(cx, cz);
      if (this.occupied[k] && this.occupied[k] !== ignore) return { ok: false, reason: 'Something is already here' };
      if (solid && isForecourt(cx, cz)) return { ok: false, reason: 'The gateway forecourt must stay clear' };
      if (isRailPillar(cx, cz)) return { ok: false, reason: 'A railway pillar stands here' };
      if (cx >= RAIL_X0 && cx <= RAIL_X1 && (def.category === 'building' || def.category === 'gateway')) return { ok: false, reason: 'Railway easement: no buildings below the line' };
      if (solid && this.deck[k]) return { ok: false, reason: 'A walkway passes overhead' };
    }
    if ('doors' in def && def.doors.length) {
      const linked = doorCells(def, x, z, rot).some((c) => this.walkableGround(c.x, c.z));
      if (!linked) return { ok: true, warning: 'Entrance is not on a path' };
    }
    if (def.id === 'stairs') {
      const e = stairEnds(def, x, z, rot);
      if (!inGrid(e.head.x, e.head.z) || !inGrid(e.foot.x, e.foot.z)) return { ok: false, reason: 'No room at the ends of the stairs' };
      if (!this.walkableGround(e.foot.x, e.foot.z)) return { ok: true, warning: 'The foot of the stairs needs a path' };
      if (!this.deck[cellIndex(e.head.x, e.head.z)]) return { ok: true, warning: 'The top of the stairs needs a walkway' };
    }
    return { ok: true };
  }

  add(defId: string, x: number, z: number, rot: number, level = 1, id = 0): Entity {
    const e: Entity = { id: id || this.nextId, def: defId, x, z, rot: rot & 3, level };
    this.nextId = Math.max(this.nextId, e.id + 1);
    this.entities.set(e.id, e);
    this.stamp(e, e.id);
    this.version++;
    this.events.emit('entities', { added: e });
    return e;
  }

  remove(id: number): Entity | undefined {
    const e = this.entities.get(id);
    if (!e) return undefined;
    this.stamp(e, 0);
    this.entities.delete(id);
    this.version++;
    this.events.emit('entities', { removed: e });
    return e;
  }

  setLevel(id: number, level: number): void {
    const e = this.entities.get(id);
    if (!e) return;
    this.events.emit('entities', { removed: e });
    e.level = level;
    this.version++;
    this.events.emit('entities', { added: e });
  }

  private stamp(e: Entity, value: number): void {
    const f = footprint(getDef(e.def), e.rot);
    for (let j = 0; j < f.d; j++) for (let i = 0; i < f.w; i++) if (inGrid(e.x + i, e.z + j)) this.occupied[cellIndex(e.x + i, e.z + j)] = value;
  }

  canPave(x: number, z: number, kind: Path): Verdict {
    if (!this.ownsCell(x, z)) return { ok: false, reason: 'You do not own this land' };
    if (isForecourt(x, z)) return { ok: false, reason: 'The gateway forecourt is permanent' };
    if (isRailPillar(x, z)) return { ok: false, reason: 'A railway pillar stands here' };
    const e = this.entityAt(x, z);
    if (e && this.blocksGround(e)) {
      const def = getDef(e.def);
      // Planters and fountains may be paved around; buildings may not.
      if (def.category === 'building' || def.category === 'gateway' || kind === Path.None) return { ok: false, reason: 'A structure is in the way' };
    }
    return this.path[cellIndex(x, z)] === kind ? { ok: false, reason: 'Already paved' } : { ok: true };
  }

  canDeck(x: number, z: number, on: boolean): Verdict {
    if (!this.ownsCell(x, z)) return { ok: false, reason: 'You do not own this land' };
    if (isRailPillar(x, z)) return { ok: false, reason: 'A railway pillar stands here' };
    if (!!this.deck[cellIndex(x, z)] === on) return { ok: false, reason: on ? 'Already built' : 'Nothing to remove' };
    const e = this.entityAt(x, z);
    if (on && e && this.blocksGround(e)) return { ok: false, reason: 'A structure is in the way' };
    return { ok: true };
  }

  setPaths(cells: { i: number; v: number }[]): void {
    for (const c of cells) this.path[c.i] = c.v;
    this.version++; this.events.emit('paths', undefined);
  }

  setDecks(cells: { i: number; v: number }[]): void {
    for (const c of cells) this.deck[c.i] = c.v;
    this.version++; this.events.emit('decks', undefined);
  }

  /** Buildings whose doors do not touch any walkable cell. */
  isConnected(e: Entity): boolean {
    const def = getDef(e.def);
    if (!('doors' in def) || !def.doors.length) return true;
    return doorCells(def, e.x, e.z, e.rot).some((c) => this.walkableGround(c.x, c.z));
  }
}
